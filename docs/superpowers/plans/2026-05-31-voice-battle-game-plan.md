# 음성 전투 게임 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` 로 이 계획을 task 단위로 구현하라. 각 step은 체크박스(`- [ ]`)로 추적한다.

**Goal:** 두 사람이 서로 다른 기기에서 접속해, (1단계) 버튼으로 (2단계) 음성으로 높이 기반 실시간 1:1 전투를 하는 웹게임을 만든다.

**Architecture:** Node.js WebSocket 권위 서버가 게임 상태의 단일 진실 원천. 전투 판정은 네트워크 의존 없는 순수 함수 모듈(`combat.js`)로 분리해 서버와 단위 테스트가 공유한다. 클라이언트는 입력(`ActionIntent`)을 보내고 서버가 내려주는 스냅샷만 그린다. 입력은 `InputSource` 추상화로 버튼→음성 교체 가능.

**Tech Stack:** Node.js, `ws`, 순수 HTML/CSS/JS (ESM), `node:test`, 네이버 CLOVA STT, 네이버 클라우드 배포

**참고 설계:** `docs/superpowers/specs/2026-05-31-voice-battle-game-design.md`

---

## 파일 구조

| 파일 | 책임 |
|------|------|
| `package.json` | 프로젝트 메타, `type: module`, 스크립트 |
| `src/shared/combat.js` | 전투 판정 순수 함수 (상수, `resolveAttack`, `applyAction`, 쿨다운) |
| `src/shared/keywords.js` | 음성 텍스트 → `ActionIntent` 키워드 매칭 (순수 함수) |
| `src/server/server.js` | HTTP + WebSocket 서버 진입점 |
| `src/server/roomManager.js` | 방 생성/참가, 2인 매칭 |
| `src/server/gameSession.js` | 한 경기의 권위 상태 + 틱 + 브로드캐스트 |
| `src/server/clova.js` | CLOVA STT 호출 래퍼 (2단계) |
| `public/index.html` | 클라이언트 화면 (방 UI + 전투 화면) |
| `public/client.js` | NetClient + GameRenderer + RoomUI |
| `public/input.js` | `InputSource` (버튼/음성 구현체) |
| `public/style.css` | 스타일 |
| `test/combat.test.js` | 전투 판정 단위 테스트 |
| `test/keywords.test.js` | 키워드 매칭 단위 테스트 |
| `.env.example` | CLOVA 키 환경변수 예시 |
| `README.md` | 실행/배포 방법 |

> 핵심 원칙: `combat.js`와 `keywords.js`는 브라우저/네트워크 의존이 없는 순수 함수. 서버·클라이언트·테스트가 모두 import 한다.

---

# Phase 1 — 전투 로직 (네트워크 없이, TDD)

## Task 1: 프로젝트 초기화

**Files:**
- Create: `package.json`

- [ ] **Step 1: package.json 작성**

```json
{
  "name": "voice-battle-game",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "test": "node --test",
    "start": "node src/server/server.js"
  },
  "dependencies": {
    "ws": "^8.18.0"
  }
}
```

- [ ] **Step 2: 의존성 설치**

Run: `npm install`
Expected: `node_modules/` 생성, ws 설치됨, exit 0

- [ ] **Step 3: 커밋**

```bash
git init
git add package.json package-lock.json
git commit -m "chore: initialize project with ws dependency"
```

> 참고: 현재 폴더가 git 저장소가 아니면 `git init`을 먼저 실행한다.

---

## Task 2: 전투 상수와 명중 판정 (`resolveAttack`)

**Files:**
- Create: `src/shared/combat.js`
- Test: `test/combat.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/combat.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack } from '../src/shared/combat.js';

test('방어 안 하면 공격 명중', () => {
  assert.equal(resolveAttack('high', null, 1000), 'hit');
});

test('같은 높이 방어면 막힘', () => {
  const defend = { kind: 'defend', height: 'high', endsAt: 2000 };
  assert.equal(resolveAttack('high', defend, 1000), 'blocked');
});

test('다른 높이 방어면 명중 (헛다리)', () => {
  const defend = { kind: 'defend', height: 'low', endsAt: 2000 };
  assert.equal(resolveAttack('high', defend, 1000), 'hit');
});

test('방어가 이미 끝났으면 명중', () => {
  const defend = { kind: 'defend', height: 'high', endsAt: 500 };
  assert.equal(resolveAttack('high', defend, 1000), 'hit');
});

test('상대가 공격 상태면 (방어 아님) 명중', () => {
  const atk = { kind: 'attack', height: 'high', endsAt: 2000 };
  assert.equal(resolveAttack('high', atk, 1000), 'hit');
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/combat.test.js`
Expected: FAIL — "Cannot find module '../src/shared/combat.js'" 또는 resolveAttack undefined

- [ ] **Step 3: 최소 구현**

`src/shared/combat.js`:
```js
export const KINDS = ['attack', 'defend'];
export const HEIGHTS = ['high', 'mid', 'low'];
export const MAX_HP = 100;
export const ATTACK_DAMAGE = 10;
export const ACTIVE_MS = { attack: 400, defend: 600 };
export const COOLDOWN_MS = { attack: 800, defend: 1000 };

// 동작이 now 시점에 아직 활성인가?
export function isActive(action, now) {
  return action != null && now < action.endsAt;
}

// 공격이 닿을 때 결과: 'hit' | 'blocked'
// attackHeight: 'high'|'mid'|'low'
// defenderAction: null | { kind, height, endsAt }
export function resolveAttack(attackHeight, defenderAction, now) {
  if (!isActive(defenderAction, now)) return 'hit';
  if (defenderAction.kind !== 'defend') return 'hit';
  return defenderAction.height === attackHeight ? 'blocked' : 'hit';
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/combat.test.js`
Expected: PASS — 5 tests pass, 0 fail

- [ ] **Step 5: 커밋**

```bash
git add src/shared/combat.js test/combat.test.js
git commit -m "feat: add height-based attack resolution (resolveAttack)"
```

---

## Task 3: 쿨다운 게이트 (`canAct`)

**Files:**
- Modify: `src/shared/combat.js`
- Test: `test/combat.test.js` (추가)

- [ ] **Step 1: 실패하는 테스트 추가**

`test/combat.test.js` 끝에 추가:
```js
import { canAct } from '../src/shared/combat.js';

test('쿨다운 기록이 없으면 행동 가능', () => {
  const player = { cooldowns: {} };
  assert.equal(canAct(player, 'attack', 1000), true);
});

test('쿨다운 중이면 행동 불가', () => {
  const player = { cooldowns: { attack: 1500 } };
  assert.equal(canAct(player, 'attack', 1000), false);
});

test('쿨다운이 지났으면 행동 가능', () => {
  const player = { cooldowns: { attack: 900 } };
  assert.equal(canAct(player, 'attack', 1000), true);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/combat.test.js`
Expected: FAIL — canAct is not a function

- [ ] **Step 3: 최소 구현**

`src/shared/combat.js`에 추가:
```js
// player.cooldowns[kind] = 다시 행동 가능해지는 시각(ms)
export function canAct(player, kind, now) {
  const readyAt = player.cooldowns?.[kind] ?? 0;
  return now >= readyAt;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/combat.test.js`
Expected: PASS — 8 tests pass

- [ ] **Step 5: 커밋**

```bash
git add src/shared/combat.js test/combat.test.js
git commit -m "feat: add cooldown gate (canAct)"
```

---

## Task 4: 동작 적용 (`applyAction`)

**Files:**
- Modify: `src/shared/combat.js`
- Test: `test/combat.test.js` (추가)

- [ ] **Step 1: 실패하는 테스트 추가**

```js
import { applyAction, createPlayer } from '../src/shared/combat.js';

test('공격이 명중하면 상대 HP 감소', () => {
  const attacker = createPlayer();
  const defender = createPlayer(); // 방어 안 함
  const result = applyAction(attacker, defender,
    { kind: 'attack', height: 'high' }, 1000);
  assert.equal(result.outcome, 'hit');
  assert.equal(defender.hp, 90);
});

test('같은 높이 방어 중이면 HP 유지', () => {
  const attacker = createPlayer();
  const defender = createPlayer();
  defender.currentAction = { kind: 'defend', height: 'high', endsAt: 2000 };
  const result = applyAction(attacker, defender,
    { kind: 'attack', height: 'high' }, 1000);
  assert.equal(result.outcome, 'blocked');
  assert.equal(defender.hp, 100);
});

test('공격 후 쿨다운이 설정됨', () => {
  const attacker = createPlayer();
  const defender = createPlayer();
  applyAction(attacker, defender, { kind: 'attack', height: 'high' }, 1000);
  assert.equal(attacker.cooldowns.attack, 1000 + 800);
});

test('쿨다운 중 동작은 거부됨', () => {
  const attacker = createPlayer();
  attacker.cooldowns.attack = 1500;
  const defender = createPlayer();
  const result = applyAction(attacker, defender,
    { kind: 'attack', height: 'high' }, 1000);
  assert.equal(result.outcome, 'rejected');
  assert.equal(defender.hp, 100);
});

test('방어는 currentAction만 설정하고 HP 변화 없음', () => {
  const player = createPlayer();
  const opponent = createPlayer();
  const result = applyAction(player, opponent,
    { kind: 'defend', height: 'low' }, 1000);
  assert.equal(result.outcome, 'defending');
  assert.equal(player.currentAction.kind, 'defend');
  assert.equal(player.currentAction.endsAt, 1000 + 600);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/combat.test.js`
Expected: FAIL — applyAction / createPlayer is not a function

- [ ] **Step 3: 최소 구현**

`src/shared/combat.js`에 추가:
```js
export function createPlayer() {
  return { hp: MAX_HP, currentAction: null, cooldowns: {} };
}

// actor가 intent를 실행. opponent는 공격 대상.
// 반환: { outcome: 'hit'|'blocked'|'defending'|'rejected', damage }
export function applyAction(actor, opponent, intent, now) {
  if (!canAct(actor, intent.kind, now)) {
    return { outcome: 'rejected', damage: 0 };
  }
  const active = { kind: intent.kind, height: intent.height,
    endsAt: now + ACTIVE_MS[intent.kind] };
  actor.currentAction = active;
  actor.cooldowns[intent.kind] = now + COOLDOWN_MS[intent.kind];

  if (intent.kind === 'defend') {
    return { outcome: 'defending', damage: 0 };
  }
  // attack
  const hit = resolveAttack(intent.height, opponent.currentAction, now);
  if (hit === 'hit') {
    opponent.hp = Math.max(0, opponent.hp - ATTACK_DAMAGE);
    return { outcome: 'hit', damage: ATTACK_DAMAGE };
  }
  return { outcome: 'blocked', damage: 0 };
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test`
Expected: PASS — 13 tests pass, 0 fail

- [ ] **Step 5: 커밋**

```bash
git add src/shared/combat.js test/combat.test.js
git commit -m "feat: add applyAction with hit/block/cooldown handling"
```

---

# Phase 2 — WebSocket 서버 + 방 매칭

## Task 5: 방 매니저 (`roomManager`)

**Files:**
- Create: `src/server/roomManager.js`
- Test: `test/room.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/room.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../src/server/roomManager.js';

test('방 생성 시 코드 반환', () => {
  const rm = new RoomManager();
  const { code } = rm.createRoom('clientA');
  assert.equal(typeof code, 'string');
  assert.equal(code.length, 4);
});

test('두 번째 참가자가 같은 방에 입장', () => {
  const rm = new RoomManager();
  const { code } = rm.createRoom('clientA');
  const result = rm.joinRoom(code, 'clientB');
  assert.equal(result.ok, true);
  assert.deepEqual(result.players, ['clientA', 'clientB']);
});

test('가득 찬 방은 입장 거부', () => {
  const rm = new RoomManager();
  const { code } = rm.createRoom('clientA');
  rm.joinRoom(code, 'clientB');
  const result = rm.joinRoom(code, 'clientC');
  assert.equal(result.ok, false);
});

test('없는 방 코드는 입장 거부', () => {
  const rm = new RoomManager();
  const result = rm.joinRoom('ZZZZ', 'clientB');
  assert.equal(result.ok, false);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/room.test.js`
Expected: FAIL — Cannot find module roomManager.js

- [ ] **Step 3: 최소 구현**

`src/server/roomManager.js`:
```js
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genCode() {
  let s = '';
  for (let i = 0; i < 4; i++) {
    s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return s;
}

export class RoomManager {
  constructor() {
    this.rooms = new Map(); // code -> { players: string[] }
  }

  createRoom(clientId) {
    let code = genCode();
    while (this.rooms.has(code)) code = genCode();
    this.rooms.set(code, { players: [clientId] });
    return { code };
  }

  joinRoom(code, clientId) {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, reason: 'not_found' };
    if (room.players.length >= 2) return { ok: false, reason: 'full' };
    room.players.push(clientId);
    return { ok: true, players: [...room.players] };
  }

  getRoom(code) {
    return this.rooms.get(code);
  }

  removeRoom(code) {
    this.rooms.delete(code);
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/room.test.js`
Expected: PASS — 4 tests pass

- [ ] **Step 5: 커밋**

```bash
git add src/server/roomManager.js test/room.test.js
git commit -m "feat: add room manager with 2-player matching"
```

---

## Task 6: 게임 세션 (권위 상태)

**Files:**
- Create: `src/server/gameSession.js`

- [ ] **Step 1: 구현 (서버 통합 후 수동 검증하므로 단위 테스트는 combat.js가 이미 커버)**

`src/server/gameSession.js`:
```js
import { createPlayer, applyAction, MAX_HP } from '../shared/combat.js';

export class GameSession {
  // sendFn(clientId, message) 으로 각 클라이언트에 전송
  constructor(playerIds, sendFn) {
    this.ids = playerIds;            // [idA, idB]
    this.send = sendFn;
    this.players = {
      [playerIds[0]]: createPlayer(),
      [playerIds[1]]: createPlayer(),
    };
    this.winner = null;
    this.startedAt = Date.now();
  }

  opponentOf(id) {
    return this.ids[0] === id ? this.ids[1] : this.ids[0];
  }

  handleIntent(clientId, intent) {
    if (this.winner) return;
    const actor = this.players[clientId];
    const opponent = this.players[this.opponentOf(clientId)];
    if (!actor || !opponent) return;
    const now = Date.now();
    const result = applyAction(actor, opponent, intent, now);
    if (opponent.hp <= 0) {
      this.winner = clientId;
    }
    this.broadcast(result);
  }

  snapshot() {
    return {
      type: 'state',
      players: {
        [this.ids[0]]: this.players[this.ids[0]],
        [this.ids[1]]: this.players[this.ids[1]],
      },
      winner: this.winner,
    };
  }

  broadcast(lastResult) {
    const snap = this.snapshot();
    snap.lastResult = lastResult;
    for (const id of this.ids) {
      this.send(id, snap);
    }
  }
}
```

- [ ] **Step 2: 구문 확인**

Run: `node -e "import('./src/server/gameSession.js').then(()=>console.log('ok'))"`
Expected: `ok` 출력, exit 0

- [ ] **Step 3: 커밋**

```bash
git add src/server/gameSession.js
git commit -m "feat: add authoritative game session"
```

---

## Task 7: WebSocket 서버 진입점

**Files:**
- Create: `src/server/server.js`

- [ ] **Step 1: 구현**

`src/server/server.js`:
```js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager } from './roomManager.js';
import { GameSession } from './gameSession.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '../../public');
const PORT = process.env.PORT || 3000;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

// 정적 파일 서빙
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

const wss = new WebSocketServer({ server: httpServer });
const rm = new RoomManager();
const sockets = new Map();   // clientId -> ws
const sessions = new Map();  // code -> GameSession
let nextId = 1;

function send(clientId, message) {
  const ws = sockets.get(clientId);
  if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

wss.on('connection', (ws) => {
  const clientId = `c${nextId++}`;
  sockets.set(clientId, ws);
  ws.send(JSON.stringify({ type: 'welcome', clientId }));

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'create') {
      const { code } = rm.createRoom(clientId);
      ws.roomCode = code;
      send(clientId, { type: 'created', code });
    } else if (msg.type === 'join') {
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
```

- [ ] **Step 2: 서버 기동 확인**

Run: `npm start`
Expected: `Server on :3000` 출력 (Ctrl+C로 종료)

- [ ] **Step 3: 커밋**

```bash
git add src/server/server.js
git commit -m "feat: add WebSocket server with rooms and sessions"
```

---

# Phase 3 — 클라이언트 (버튼 입력) + 두 기기 동기화

## Task 8: 입력 추상화 (`InputSource` — 버튼)

**Files:**
- Create: `public/input.js`

- [ ] **Step 1: 구현**

`public/input.js`:
```js
// onIntent(intent) 콜백으로 ActionIntent {kind, height} 방출
export class ButtonInputSource {
  constructor(rootEl, onIntent) {
    this.root = rootEl;
    this.onIntent = onIntent;
  }
  mount() {
    const buttons = [
      ['attack', 'high', '상단공격'], ['attack', 'mid', '중단공격'], ['attack', 'low', '하단공격'],
      ['defend', 'high', '상단방어'], ['defend', 'mid', '중단방어'], ['defend', 'low', '하단방어'],
    ];
    for (const [kind, height, label] of buttons) {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = `act ${kind}`;
      b.onclick = () => this.onIntent({ kind, height });
      this.root.appendChild(b);
    }
  }
}
```

- [ ] **Step 2: 커밋**

```bash
git add public/input.js
git commit -m "feat: add ButtonInputSource"
```

---

## Task 9: 클라이언트 (NetClient + Renderer + RoomUI)

**Files:**
- Create: `public/client.js`
- Create: `public/index.html`
- Create: `public/style.css`

- [ ] **Step 1: index.html 작성**

`public/index.html`:
```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>음성 전투 게임</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="room-ui">
    <h1>음성 전투 게임</h1>
    <button id="create-btn">방 만들기</button>
    <div>
      <input id="code-input" placeholder="방 코드" maxlength="4">
      <button id="join-btn">참가</button>
    </div>
    <p id="room-status"></p>
  </div>

  <div id="game-ui" hidden>
    <div class="hp-bars">
      <div>나: <span id="my-hp">100</span></div>
      <div>상대: <span id="opp-hp">100</span></div>
    </div>
    <p id="result-msg"></p>
    <div id="controls"></div>
  </div>

  <script type="module" src="client.js"></script>
</body>
</html>
```

- [ ] **Step 2: client.js 작성**

`public/client.js`:
```js
import { ButtonInputSource } from './input.js';

const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
let myId = null;

const roomUI = document.getElementById('room-ui');
const gameUI = document.getElementById('game-ui');
const status = document.getElementById('room-status');
const myHp = document.getElementById('my-hp');
const oppHp = document.getElementById('opp-hp');
const resultMsg = document.getElementById('result-msg');

function sendAction(intent) {
  ws.send(JSON.stringify({ type: 'action', intent }));
}

ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.type === 'welcome') {
    myId = msg.clientId;
  } else if (msg.type === 'created') {
    status.textContent = `방 코드: ${msg.code} — 상대에게 공유하세요`;
  } else if (msg.type === 'joinFailed') {
    status.textContent = `참가 실패: ${msg.reason}`;
  } else if (msg.type === 'start') {
    roomUI.hidden = true;
    gameUI.hidden = false;
    const input = new ButtonInputSource(document.getElementById('controls'), sendAction);
    input.mount();
  } else if (msg.type === 'state') {
    render(msg);
  } else if (msg.type === 'opponentLeft') {
    resultMsg.textContent = '상대가 나갔습니다.';
  }
};

function render(snap) {
  const ids = Object.keys(snap.players);
  const oppId = ids.find((id) => id !== myId);
  myHp.textContent = snap.players[myId]?.hp ?? '-';
  oppHp.textContent = snap.players[oppId]?.hp ?? '-';
  if (snap.winner) {
    resultMsg.textContent = snap.winner === myId ? '승리!' : '패배...';
  } else if (snap.lastResult) {
    resultMsg.textContent = { hit: '명중!', blocked: '막힘', rejected: '쿨다운', defending: '방어' }[snap.lastResult.outcome] || '';
  }
}

document.getElementById('create-btn').onclick = () => ws.send(JSON.stringify({ type: 'create' }));
document.getElementById('join-btn').onclick = () => {
  const code = document.getElementById('code-input').value.toUpperCase();
  ws.send(JSON.stringify({ type: 'join', code }));
};
```

- [ ] **Step 3: style.css 작성**

`public/style.css`:
```css
body { font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 16px; }
.hp-bars { display: flex; justify-content: space-between; font-size: 1.2rem; margin-bottom: 12px; }
#controls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.act { padding: 16px; font-size: 1rem; border: none; border-radius: 8px; color: #fff; }
.act.attack { background: #d9534f; }
.act.defend { background: #428bca; }
#result-msg { font-size: 1.4rem; font-weight: bold; min-height: 1.6em; text-align: center; }
@media (max-width: 480px) { .act { padding: 20px 8px; } }
```

- [ ] **Step 4: 수동 통합 검증 (1단계 완성 — 동기화 증명)**

Run: `npm start`
브라우저 두 탭에서 `http://localhost:3000` 열기:
1. 탭1에서 "방 만들기" → 코드 확인
2. 탭2에서 코드 입력 후 "참가"
3. 두 탭 모두 전투 화면 전환 확인
4. 탭1에서 "상단공격" → 탭2의 "상대 HP"가 90으로 감소하는지 확인
5. 탭2에서 "상단방어" 누른 직후 탭1이 "상단공격" → "막힘" 표시 + HP 유지 확인
6. HP 0까지 반복 → "승리/패배" 표시 확인

Expected: 두 탭의 HP가 항상 일치, 막힘/명중이 규칙대로 동작

- [ ] **Step 5: 커밋**

```bash
git add public/
git commit -m "feat: add client with button input, rendering, room UI (Phase 1 complete)"
```

> **🎯 마일스톤: 여기까지가 1단계. 버튼으로 두 기기가 싸우는 게임이 완성됨. 과제 성공 기준 충족.**

---

# Phase 4 — 배포 (HTTPS)

## Task 10: 네이버 클라우드 배포 + HTTPS

**Files:**
- Create: `README.md`

- [ ] **Step 1: README에 배포 절차 작성**

`README.md`:
```markdown
# 음성 전투 게임

## 로컬 실행
1. `npm install`
2. `npm start`
3. 브라우저에서 http://localhost:3000

## 테스트
`npm test`

## 네이버 클라우드 배포
1. 서버 인스턴스에 Node.js 18+ 설치
2. 코드 업로드 후 `npm install --production`
3. 방화벽에서 사용 포트 개방
4. **HTTPS 필수** (마이크 권한용): Nginx 리버스 프록시 + Let's Encrypt 인증서
   - Nginx가 443에서 받아 ws/wss를 3000 포트로 프록시
5. `PORT=3000 npm start` (pm2 등으로 데몬화 권장)

## 사용법
1. 한 명이 "방 만들기" → 코드 공유
2. 다른 기기에서 코드 입력 후 "참가"
3. 버튼(또는 음성)으로 상/중/하단 공격·방어
```

- [ ] **Step 2: 실기기 2대 검증**

배포 후 서로 다른 기기(PC + 스마트폰)에서 https URL 접속 → Task 9 Step 4의 시나리오 반복.
Expected: 다른 네트워크의 두 기기가 연결되어 전투 동기화됨

- [ ] **Step 3: 커밋**

```bash
git add README.md
git commit -m "docs: add deployment guide with HTTPS requirement"
```

---

# Phase 5 — 음성 입력 (푸시투토크 + CLOVA)

## Task 11: 키워드 매칭 (`keywords.js`, TDD)

**Files:**
- Create: `src/shared/keywords.js`
- Test: `test/keywords.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/keywords.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntent } from '../src/shared/keywords.js';

test('상단 공격 인식', () => {
  assert.deepEqual(parseIntent('상단 공격'), { kind: 'attack', height: 'high' });
});

test('동의어: 머리 때려 → 상단 공격', () => {
  assert.deepEqual(parseIntent('머리 때려'), { kind: 'attack', height: 'high' });
});

test('막아 + 아래 → 하단 방어', () => {
  assert.deepEqual(parseIntent('아래 막아'), { kind: 'defend', height: 'low' });
});

test('높이 없으면 중단 기본값', () => {
  assert.deepEqual(parseIntent('공격'), { kind: 'attack', height: 'mid' });
});

test('종류 못 찾으면 null', () => {
  assert.equal(parseIntent('안녕하세요'), null);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/keywords.test.js`
Expected: FAIL — parseIntent is not a function

- [ ] **Step 3: 최소 구현**

`src/shared/keywords.js`:
```js
const KIND_WORDS = {
  attack: ['공격', '때려', '쳐', '치기', '공겨'],
  defend: ['방어', '막아', '가드', '막기', '방여'],
};
const HEIGHT_WORDS = {
  high: ['상단', '위', '머리', '윗'],
  mid: ['중단', '기본', '가운데', '몸'],
  low: ['하단', '아래', '다리', '발'],
};

function findMatch(text, table) {
  for (const [key, words] of Object.entries(table)) {
    if (words.some((w) => text.includes(w))) return key;
  }
  return null;
}

// 음성 텍스트 → ActionIntent | null
export function parseIntent(text) {
  const kind = findMatch(text, KIND_WORDS);
  if (!kind) return null;                  // 종류 못 찾으면 동작 안 함
  const height = findMatch(text, HEIGHT_WORDS) ?? 'mid'; // 높이 없으면 중단 기본값
  return { kind, height };
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test`
Expected: PASS — 전체 테스트 통과 (combat + room + keywords)

- [ ] **Step 5: 커밋**

```bash
git add src/shared/keywords.js test/keywords.test.js
git commit -m "feat: add voice keyword matching (parseIntent)"
```

---

## Task 12: CLOVA STT 서버 래퍼

**Files:**
- Create: `src/server/clova.js`
- Create: `.env.example`
- Modify: `src/server/server.js`

- [ ] **Step 1: .env.example 작성**

`.env.example`:
```
CLOVA_INVOKE_URL=https://...apigw.ntruss.com/recog/v1/stt
CLOVA_SECRET_KEY=your_secret_key_here
PORT=3000
```

- [ ] **Step 2: clova.js 작성**

`src/server/clova.js`:
```js
// 오디오 버퍼(Buffer)를 CLOVA STT로 보내 텍스트 반환
export async function recognize(audioBuffer) {
  const url = `${process.env.CLOVA_INVOKE_URL}?lang=Kor`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-CLOVASPEECH-API-KEY': process.env.CLOVA_SECRET_KEY,
      'Content-Type': 'application/octet-stream',
    },
    body: audioBuffer,
  });
  if (!res.ok) throw new Error(`CLOVA ${res.status}`);
  const data = await res.json();
  return data.text ?? '';
}
```

> CLOVA STT 정확한 엔드포인트·헤더는 네이버 클라우드 콘솔의 발급 정보에 맞춰 조정한다. 핵심은 "오디오 → 텍스트" 한 함수로 격리하는 것.

- [ ] **Step 3: server.js에 음성 메시지 핸들러 추가**

`src/server/server.js`의 `ws.on('message', ...)` 안, `action` 분기 다음에 추가:
```js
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
```

그리고 server.js 상단 import에 추가:
```js
import { recognize } from './clova.js';
import { parseIntent } from '../shared/keywords.js';
```
(`ws.on('message')` 콜백을 `async (raw) => {` 로 변경)

- [ ] **Step 4: 구문/기동 확인**

Run: `npm start`
Expected: `Server on :3000`, 에러 없음

- [ ] **Step 5: 커밋**

```bash
git add src/server/clova.js .env.example src/server/server.js
git commit -m "feat: add CLOVA STT routing through server"
```

---

## Task 13: 음성 입력 소스 (푸시투토크)

**Files:**
- Modify: `public/input.js`
- Modify: `public/client.js`
- Modify: `public/index.html`

- [ ] **Step 1: VoiceInputSource 추가**

`public/input.js`에 추가:
```js
// 푸시투토크: 버튼 누르는 동안만 녹음 → 떼면 서버로 전송
export class VoiceInputSource {
  constructor(buttonEl, ws) {
    this.button = buttonEl;
    this.ws = ws;
    this.recorder = null;
    this.chunks = [];
  }

  async mount() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const start = async () => {
      this.chunks = [];
      this.recorder = new MediaRecorder(stream);
      this.recorder.ondataavailable = (e) => this.chunks.push(e.data);
      this.recorder.onstop = () => this.send();
      this.recorder.start();
    };
    const stop = () => { if (this.recorder?.state === 'recording') this.recorder.stop(); };

    this.button.onmousedown = start;
    this.button.onmouseup = stop;
    this.button.ontouchstart = (e) => { e.preventDefault(); start(); };
    this.button.ontouchend = (e) => { e.preventDefault(); stop(); };
  }

  async send() {
    const blob = new Blob(this.chunks, { type: 'audio/webm' });
    const buf = await blob.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    this.ws.send(JSON.stringify({ type: 'voice', audio: base64 }));
  }
}
```

- [ ] **Step 2: index.html에 음성 버튼 추가**

`#controls` 다음에 추가:
```html
    <button id="voice-btn">🎤 누르고 말하기</button>
    <p id="voice-text"></p>
```

- [ ] **Step 3: client.js에서 음성 소스 연결 + 인식 결과 표시**

`start` 분기 안, 버튼 입력 mount 다음에 추가:
```js
    const voice = new VoiceInputSource(document.getElementById('voice-btn'), ws);
    voice.mount().catch(() => {
      document.getElementById('voice-text').textContent = '마이크 권한이 필요합니다 (버튼으로 플레이 가능)';
    });
```

`onmessage`에 분기 추가:
```js
  } else if (msg.type === 'recognized') {
    document.getElementById('voice-text').textContent =
      msg.intent ? `"${msg.text}" → ${msg.intent.kind}/${msg.intent.height}` : `"${msg.text}" (다시 말해주세요)`;
```

client.js 상단 import 수정:
```js
import { ButtonInputSource, VoiceInputSource } from './input.js';
```

- [ ] **Step 4: 수동 검증 (HTTPS 환경)**

배포된 https URL에서 두 기기 접속:
1. 🎤 버튼을 누른 채 "상단 공격" 말하고 떼기
2. 인식 텍스트 + intent 표시 확인
3. 상대 HP 감소 확인
4. 마이크 거부 시 버튼으로 정상 플레이되는지 확인 (폴백)

Expected: 음성으로 동작 발동, 인식 실패 시 게임 안 멈춤

- [ ] **Step 5: 커밋**

```bash
git add public/
git commit -m "feat: add push-to-talk voice input (Phase 5 complete)"
```

---

# 검증 (전체)

## Task 14: 최종 검증 (VERIFY.md)

- [ ] **Step 1: 전체 단위 테스트**

Run: `npm test`
Expected: 전체 PASS (combat + room + keywords), 0 fail

- [ ] **Step 2: VERIFY.md 체크리스트 수행**

설계 검증 항목을 실기기 2대로 확인:
1. 음성 인식 속도 (체감 지연 허용 범위)
2. 발음이 조금 달라도 동작 (동의어 매칭)
3. 두 기기 화면 HP 일치
4. 막힘/명중이 직관적으로 표시

- [ ] **Step 3: 최종 커밋**

```bash
git add -A
git commit -m "chore: final verification pass"
```

---

## 실패 시 줄일 범위 (설계 문서 8절)

막히면 순서대로:
1. **Phase 5(음성) 생략** → 버튼 전용 실시간 대전 (Phase 1~4만으로 완성된 게임)
2. **실시간 → 반실시간** (동시 입력 후 라운드 단위 해결)
3. **6동작 → 3동작** (상/중/하 공격 + 단일 방어)

---

## Self-Review 메모

- ✅ Spec 커버리지: 방 매칭(T5), 권위 서버(T6-7), 높이 전투(T2-4), 음성(T11-13), 동기화 검증(T9), 배포/HTTPS(T10) — 설계 7개 섹션 모두 task로 매핑됨
- ✅ 플레이스홀더 없음: 모든 코드 step에 실제 코드 포함
- ✅ 타입 일관성: `ActionIntent{kind,height}`, `resolveAttack`, `applyAction`, `canAct`, `parseIntent` 시그니처가 정의-사용 전반에서 일치
- ⚠️ CLOVA 엔드포인트/헤더는 콘솔 발급 정보에 맞춰 조정 필요 (T12에 명시) — `recognize()` 함수로 격리되어 변경 영향 최소
