import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager } from './roomManager.js';
import { GameSession } from './gameSession.js';
import { recognize } from './clova.js';
import { parseIntent } from '../shared/keywords.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '../../public');
const PORT = process.env.PORT || 3000;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const httpServer = http.createServer((req, res) => {
  let urlPath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.join(PUBLIC_DIR, urlPath);
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); res.end(); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'text/plain' });
    res.end(data);
  });
});

// maxPayload: 거대 base64 오디오 메시지로 인한 메모리 고갈 방지 (1MB)
const wss = new WebSocketServer({ server: httpServer, maxPayload: 1 * 1024 * 1024 });
const rm = new RoomManager();
const sockets = new Map();
const sessions = new Map();
let nextId = 1;

function send(clientId, message) {
  const ws = sockets.get(clientId);
  if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

wss.on('connection', (ws) => {
  const clientId = `c${nextId++}`;
  sockets.set(clientId, ws);
  ws.send(JSON.stringify({ type: 'welcome', clientId }));

  ws.on('message', async (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'create') {
      const { code } = rm.createRoom(clientId);
      ws.roomCode = code;
      send(clientId, { type: 'created', code });
    } else if (msg.type === 'join') {
      if (sessions.has(msg.code)) { send(clientId, { type: 'joinFailed', reason: 'in_progress' }); return; }
      const result = rm.joinRoom(msg.code, clientId);
      if (!result.ok) { send(clientId, { type: 'joinFailed', reason: result.reason }); return; }
      ws.roomCode = msg.code;
      const session = new GameSession(result.players, send);
      sessions.set(msg.code, session);
      for (const id of result.players) send(id, { type: 'start', players: result.players });
      session.broadcast(null);
    } else if (msg.type === 'action') {
      const session = sessions.get(ws.roomCode);
      if (session) session.handleIntent(clientId, msg.intent);
    } else if (msg.type === 'voice') {
      // msg.audio: base64 인코딩된 오디오
      try {
        const buf = Buffer.from(msg.audio, 'base64');
        const text = await recognize(buf);
        const intent = parseIntent(text);
        send(clientId, { type: 'recognized', text, intent });
        if (intent) {
          const session = sessions.get(ws.roomCode);
          if (session) session.handleIntent(clientId, intent);
        }
      } catch (e) {
        send(clientId, { type: 'recognized', text: '', intent: null, error: 'stt_failed' });
      }
    }
  });

  ws.on('close', () => {
    sockets.delete(clientId);
    if (ws.roomCode) {
      const session = sessions.get(ws.roomCode);
      if (session) {
        const opp = session.opponentOf(clientId);
        send(opp, { type: 'opponentLeft' });
      }
      sessions.delete(ws.roomCode);
      rm.removeRoom(ws.roomCode);
    }
  });
});

httpServer.listen(PORT, () => console.log(`Server on :${PORT}`));
