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
 * Opens a WebSocket, attaches a message queue so no messages are lost,
 * and resolves with { ws, recv, send } once the socket is OPEN.
 */
function connectClient(url, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error(`WebSocket connection to ${url} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const ws = new WebSocket(url);

    const queue = [];
    const waiters = [];

    function dispatch(msg) {
      const idx = waiters.findIndex(w => w.type === msg.type);
      if (idx !== -1) {
        const [waiter] = waiters.splice(idx, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(msg);
      } else {
        queue.push(msg);
      }
    }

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

    function recv(type, recvTimeout = 5000) {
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

test('two clients connect, create/join a room, and receive initial game state', async () => {
  let serverProc = null;
  let wsA = null;
  let wsB = null;

  try {
    // 1. Start the server
    serverProc = await spawnServer(TEST_PORT);

    // 2. Open two WebSocket connections
    const [clientA, clientB] = await Promise.all([
      connectClient(WS_URL),
      connectClient(WS_URL),
    ]);
    wsA = clientA.ws;
    wsB = clientB.ws;

    // 3. Receive welcome messages (clientId)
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

    // 4. Client A creates a room
    clientA.send({ type: 'create' });
    const created = await clientA.recv('created');
    const { code } = created;
    assert.ok(typeof code === 'string' && code.length === 4,
      'Room code should be 4 characters');

    // 5. Client B joins; both receive 'start' then initial 'state'
    const startPromises = Promise.all([
      clientA.recv('start'),
      clientB.recv('start'),
    ]);
    clientB.send({ type: 'join', code });
    const [startA, startB] = await startPromises;

    assert.ok(Array.isArray(startA.players) && startA.players.length === 2,
      'start message should list 2 players');
    assert.ok(startA.players.includes(clientIdA), 'start.players must include client A');
    assert.ok(startA.players.includes(clientIdB), 'start.players must include client B');
    assert.deepEqual(startA.players, startB.players,
      'Both clients should see the same player list');

    // 6. Both receive the initial state snapshot (phase: 'round')
    const [initStateA, initStateB] = await Promise.all([
      clientA.recv('state'),
      clientB.recv('state'),
    ]);

    // phase should be 'round' (game starts immediately)
    assert.equal(initStateA.phase, 'round', 'Game should start in round phase');
    assert.equal(initStateB.phase, 'round', 'Game should start in round phase');

    // Both clients see a non-empty phrase to pronounce
    assert.ok(typeof initStateA.phrase === 'string' && initStateA.phrase.length > 0,
      'Initial state should contain a phrase');
    assert.equal(initStateA.phrase, initStateB.phrase,
      'Both clients should see the same phrase');

    // deadline should be in the future
    assert.ok(initStateA.deadline > Date.now(),
      'deadline should be in the future');

    // Both players start at 100 HP
    assert.equal(initStateA.players[clientIdA].hp, 100,
      'Initial HP for A should be 100 (seen by A)');
    assert.equal(initStateA.players[clientIdB].hp, 100,
      'Initial HP for B should be 100 (seen by A)');
    assert.equal(initStateB.players[clientIdA].hp, 100,
      'Initial HP for A should be 100 (seen by B)');
    assert.equal(initStateB.players[clientIdB].hp, 100,
      'Initial HP for B should be 100 (seen by B)');

    // submitted flags should be false for both players initially
    assert.equal(initStateA.players[clientIdA].submitted, false,
      'A should not be submitted yet');
    assert.equal(initStateA.players[clientIdB].submitted, false,
      'B should not be submitted yet');

    // 7. SYNCHRONIZATION CHECK: both clients agree on game state
    assert.equal(
      initStateA.players[clientIdA].hp,
      initStateB.players[clientIdA].hp,
      "Both clients must agree on A's HP (synchronization check)"
    );
    assert.equal(
      initStateA.players[clientIdB].hp,
      initStateB.players[clientIdB].hp,
      "Both clients must agree on B's HP (synchronization check)"
    );

  } finally {
    if (wsA) wsA.close();
    if (wsB) wsB.close();
    if (serverProc && !serverProc.killed) serverProc.kill();
  }
});
