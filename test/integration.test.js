import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ENTRY = path.join(__dirname, '..', 'src', 'server', 'server.js');
const TEST_PORT = 3199;
const WS_URL = `ws://localhost:${TEST_PORT}`;

// ── helpers ──────────────────────────────────────────────────────────────────

/**
 * Waits for the next WebSocket message of a given type.
 * Resolves with the parsed message, rejects on timeout or socket close.
 * Safe to call before the socket is open — messages are queued by the event loop.
 */
function nextMsg(ws, type, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.removeListener('message', handler);
      ws.removeListener('close', closeHandler);
      reject(new Error(`Timed out waiting for message type "${type}" after ${timeoutMs}ms`));
    }, timeoutMs);

    function handler(raw) {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (msg.type === type) {
        clearTimeout(timer);
        ws.removeListener('message', handler);
        ws.removeListener('close', closeHandler);
        resolve(msg);
      }
    }

    function closeHandler() {
      clearTimeout(timer);
      ws.removeListener('message', handler);
      reject(new Error(`WebSocket closed while waiting for message type "${type}"`));
    }

    ws.on('message', handler);
    ws.on('close', closeHandler);
  });
}

/**
 * Opens a WebSocket, attaches a message queue so no messages are lost,
 * and resolves with { ws, firstMsg(type) } once the socket is OPEN.
 *
 * We register the 'message' listener immediately (before open) so messages
 * sent by the server right after the TCP handshake are not missed.
 */
function connectClient(url, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error(`WebSocket connection to ${url} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const ws = new WebSocket(url);

    // Buffer for messages that arrive before nextMsg() is called
    const queue = [];
    const waiters = [];   // { type, resolve, reject }

    function dispatch(msg) {
      // Check if any waiter is interested in this type
      const idx = waiters.findIndex(w => w.type === msg.type);
      if (idx !== -1) {
        const [waiter] = waiters.splice(idx, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(msg);
      } else {
        queue.push(msg);
      }
    }

    // Register message listener immediately — before 'open' fires
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      dispatch(msg);
    });

    ws.on('close', () => {
      for (const w of waiters) {
        clearTimeout(w.timer);
        w.reject(new Error(`WebSocket closed while waiting for message type "${w.type}"`));
      }
      waiters.length = 0;
    });

    ws.on('error', (err) => {
      for (const w of waiters) {
        clearTimeout(w.timer);
        w.reject(err);
      }
      waiters.length = 0;
    });

    /**
     * Returns a promise for the next message of `type` from this socket.
     * Messages already in the queue are checked first.
     */
    function recv(type, recvTimeout = 3000) {
      // Check queue first
      const idx = queue.findIndex(m => m.type === type);
      if (idx !== -1) {
        const [msg] = queue.splice(idx, 1);
        return Promise.resolve(msg);
      }
      return new Promise((res, rej) => {
        const t = setTimeout(() => {
          const i = waiters.findIndex(w => w.resolve === res);
          if (i !== -1) waiters.splice(i, 1);
          rej(new Error(`Timed out waiting for message type "${type}" after ${recvTimeout}ms`));
        }, recvTimeout);
        waiters.push({ type, resolve: res, reject: rej, timer: t });
      });
    }

    function send(obj) {
      ws.send(JSON.stringify(obj));
    }

    ws.once('open', () => {
      clearTimeout(timer);
      resolve({ ws, recv, send });
    });

    ws.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

/**
 * Spawns the server as a child process, waits until stdout contains 'Server on',
 * then resolves with the child process handle.
 */
function spawnServer(port, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      process.execPath,
      [SERVER_ENTRY],
      {
        env: { ...process.env, PORT: String(port) },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`Server did not become ready within ${timeoutMs}ms`));
    }, timeoutMs);

    let started = false;

    proc.stdout.on('data', (chunk) => {
      if (!started && chunk.toString().includes('Server on')) {
        started = true;
        clearTimeout(timer);
        resolve(proc);
      }
    });

    proc.stderr.on('data', (d) => {
      process.stderr.write(`[server-err] ${d}`);
    });

    proc.once('error', (err) => { clearTimeout(timer); reject(err); });
    proc.once('exit', (code) => {
      if (!started) {
        clearTimeout(timer);
        reject(new Error(`Server exited with code ${code} before becoming ready`));
      }
    });
  });
}

// ── integration test ──────────────────────────────────────────────────────────

test('two clients connect, create/join a room, and battle with synchronized authoritative state', async () => {
  let serverProc = null;
  let wsA = null;
  let wsB = null;

  try {
    // ── 1. Start the server ──────────────────────────────────────────────────
    serverProc = await spawnServer(TEST_PORT);

    // ── 2. Open two WebSocket connections ────────────────────────────────────
    // connectClient registers the message listener BEFORE 'open' fires,
    // so the server's immediate 'welcome' message is never missed.
    const [clientA, clientB] = await Promise.all([
      connectClient(WS_URL),
      connectClient(WS_URL),
    ]);
    wsA = clientA.ws;
    wsB = clientB.ws;

    // ── 3. Capture welcome messages (clientId) ───────────────────────────────
    const [welcomeA, welcomeB] = await Promise.all([
      clientA.recv('welcome'),
      clientB.recv('welcome'),
    ]);
    const clientIdA = welcomeA.clientId;
    const clientIdB = welcomeB.clientId;

    assert.ok(typeof clientIdA === 'string' && clientIdA.length > 0,
      'Client A should receive a clientId');
    assert.ok(typeof clientIdB === 'string' && clientIdB.length > 0,
      'Client B should receive a clientId');
    assert.notEqual(clientIdA, clientIdB, 'Client IDs must be unique');

    // ── 4. Client A creates a room ───────────────────────────────────────────
    clientA.send({ type: 'create' });
    const created = await clientA.recv('created');
    const { code } = created;
    assert.ok(typeof code === 'string' && code.length === 4,
      'Room code should be 4 characters');

    // ── 5. Client B joins; both clients receive 'start' then initial 'state' ─
    // Set up listeners BEFORE sending join to avoid any race.
    const startPromises = Promise.all([
      clientA.recv('start'),
      clientB.recv('start'),
    ]);
    clientB.send({ type: 'join', code });
    const [startA] = await startPromises;

    assert.ok(Array.isArray(startA.players) && startA.players.length === 2,
      'start message should list 2 players');
    assert.ok(startA.players.includes(clientIdA), 'start.players must include client A');
    assert.ok(startA.players.includes(clientIdB), 'start.players must include client B');

    // Initial state broadcast (both players HP = 100)
    const [initStateA, initStateB] = await Promise.all([
      clientA.recv('state'),
      clientB.recv('state'),
    ]);

    assert.equal(initStateA.players[clientIdA].hp, 100,
      'Initial HP for A should be 100 (seen by A)');
    assert.equal(initStateA.players[clientIdB].hp, 100,
      'Initial HP for B should be 100 (seen by A)');
    assert.equal(initStateB.players[clientIdA].hp, 100,
      'Initial HP for A should be 100 (seen by B)');
    assert.equal(initStateB.players[clientIdB].hp, 100,
      'Initial HP for B should be 100 (seen by B)');

    // ── 6. Client A attacks; B is not defending → should be a hit ────────────
    // Register state listeners BEFORE sending action.
    const postStatePromises = Promise.all([
      clientA.recv('state'),
      clientB.recv('state'),
    ]);
    clientA.send({ type: 'action', intent: { kind: 'attack', height: 'high' } });
    const [postStateA, postStateB] = await postStatePromises;

    // ── 7a. B's HP dropped by 10 (ATTACK_DAMAGE) ─────────────────────────────
    assert.equal(postStateA.players[clientIdB].hp, 90,
      `B's hp seen by A should be 90, got ${postStateA.players[clientIdB].hp}`);
    assert.equal(postStateB.players[clientIdB].hp, 90,
      `B's hp seen by B should be 90, got ${postStateB.players[clientIdB].hp}`);

    // ── 7b. lastResult.outcome === 'hit' ──────────────────────────────────────
    assert.equal(postStateA.lastResult?.outcome, 'hit',
      `lastResult.outcome seen by A should be "hit", got "${postStateA.lastResult?.outcome}"`);
    assert.equal(postStateB.lastResult?.outcome, 'hit',
      `lastResult.outcome seen by B should be "hit", got "${postStateB.lastResult?.outcome}"`);

    // ── 7c. SYNCHRONIZATION CHECK: both clients agree on B's HP ──────────────
    assert.equal(
      postStateA.players[clientIdB].hp,
      postStateB.players[clientIdB].hp,
      "Both clients must agree on B's HP (synchronization check)"
    );

    // A's HP should remain unchanged
    assert.equal(postStateA.players[clientIdA].hp, 100,
      "A's HP should still be 100 (seen by A)");
    assert.equal(postStateB.players[clientIdA].hp, 100,
      "A's HP should still be 100 (seen by B)");

  } finally {
    // ── 8. Clean shutdown ─────────────────────────────────────────────────────
    if (wsA) wsA.close();
    if (wsB) wsB.close();
    if (serverProc && !serverProc.killed) serverProc.kill();
  }
});
