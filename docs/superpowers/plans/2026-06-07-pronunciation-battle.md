# 발음 정확도 전투 게임 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기존 공격·방어·높이 전투 시스템을 한국어 발음 정확도 라운드 대결로 전면 교체한다.

**Architecture:** 서버가 라운드마다 한국어 발음 테스트 문장을 랜덤 선택해 두 플레이어에게 동시 전송한다. 각 플레이어는 10초 내 🎤 버튼으로 발음을 제출하고, CLOVA STT 결과와 목표 문장의 Levenshtein 유사도로 정확도(0~100)를 산출한다. 정확도가 높은 플레이어가 `Math.round(score × 0.2)` 데미지를 상대에게 입힌다. HP 100에서 먼저 0이 되는 쪽이 패배.

**Tech Stack:** Node.js ESM, WebSocket (ws), CLOVA Speech STT, node:test

---

## 파일 맵

| 파일 | 변경 |
|------|------|
| `src/shared/pronunciation.js` | **신규** — levenshtein, scoreSimilarity, computeDamage, createPlayer |
| `src/shared/phrases.js` | **신규** — PHRASES 배열, getRandomPhrase |
| `test/pronunciation.test.js` | **신규** — pronunciation.js 단위 테스트 |
| `test/phrases.test.js` | **신규** — phrases.js 단위 테스트 |
| `src/server/gameSession.js` | **전면 재작성** — 라운드 기반 상태 머신 |
| `src/server/server.js` | **수정** — action 핸들러 제거, voice 핸들러·join 핸들러 변경 |
| `public/input.js` | **수정** — ButtonInputSource 제거 |
| `public/index.html` | **수정** — 문장·타이머·점수 UI로 교체 |
| `public/style.css` | **수정** — 발음 게임 스타일 |
| `public/client.js` | **전면 재작성** — 새 StateSnapshot 렌더링 |
| `test/combat.test.js` | **삭제** |
| `test/keywords.test.js` | **삭제** |
| `src/shared/combat.js` | **삭제** |
| `src/shared/keywords.js` | **삭제** |

---

## Task 1: pronunciation.js (핵심 순수 함수)

**Files:**
- Create: `src/shared/pronunciation.js`
- Create: `test/pronunciation.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/pronunciation.test.js` 파일을 새로 만든다:

```js
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { scoreSimilarity, computeDamage, createPlayer } from '../src/shared/pronunciation.js'

describe('scoreSimilarity', () => {
  it('완전 일치 시 100 반환', () => {
    assert.equal(scoreSimilarity('간장공장공장장', '간장공장공장장'), 100)
  })
  it('공백 무시하고 비교', () => {
    assert.equal(scoreSimilarity('간장 공장 공장장', '간장공장공장장'), 100)
  })
  it('빈 결과 시 0 반환', () => {
    assert.equal(scoreSimilarity('간장공장', ''), 0)
  })
  it('부분 일치 시 0 초과 100 미만 반환', () => {
    const s = scoreSimilarity('간장공장', '간장')
    assert.ok(s > 0 && s < 100)
  })
})

describe('computeDamage', () => {
  it('100점 → 20 데미지', () => {
    assert.equal(computeDamage(100), 20)
  })
  it('0점 → 0 데미지', () => {
    assert.equal(computeDamage(0), 0)
  })
  it('85점 → 17 데미지', () => {
    assert.equal(computeDamage(85), 17)
  })
})

describe('createPlayer', () => {
  it('hp 100으로 초기화', () => {
    assert.equal(createPlayer().hp, 100)
  })
})
```

- [ ] **Step 2: 테스트 실행 → FAIL 확인**

```bash
node --test test/pronunciation.test.js
```

Expected: 모듈 없음 오류

- [ ] **Step 3: 구현**

`src/shared/pronunciation.js` 파일을 새로 만든다:

```js
export const MAX_HP = 100

export function createPlayer() {
  return { hp: MAX_HP }
}

function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0)
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1]
      else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

export function scoreSimilarity(target, result) {
  const t = target.replace(/\s+/g, '').trim()
  const r = (result ?? '').replace(/\s+/g, '').trim()
  if (t.length === 0) return 100
  const dist = levenshtein(t, r)
  return Math.round((1 - dist / Math.max(t.length, r.length)) * 100)
}

export function computeDamage(score) {
  return Math.round(score * 0.2)
}
```

- [ ] **Step 4: 테스트 PASS 확인**

```bash
node --test test/pronunciation.test.js
```

Expected: 전체 PASS

- [ ] **Step 5: 커밋**

```bash
git add src/shared/pronunciation.js test/pronunciation.test.js
git commit -m "feat: add pronunciation scoring module"
```

---

## Task 2: phrases.js (발음 문장 목록)

**Files:**
- Create: `src/shared/phrases.js`
- Create: `test/phrases.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/phrases.test.js` 파일을 새로 만든다:

```js
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { getRandomPhrase, PHRASES } from '../src/shared/phrases.js'

describe('PHRASES', () => {
  it('5개 이상 문장 포함', () => {
    assert.ok(PHRASES.length >= 5)
  })
  it('각 문장은 빈 문자열이 아님', () => {
    PHRASES.forEach(p => assert.ok(p.length > 0))
  })
})

describe('getRandomPhrase', () => {
  it('PHRASES 목록에 있는 문장 반환', () => {
    const phrase = getRandomPhrase()
    assert.ok(PHRASES.includes(phrase))
  })
  it('여러 번 호출 시 다양한 결과 반환', () => {
    const results = new Set(Array.from({ length: 30 }, () => getRandomPhrase()))
    assert.ok(results.size > 1)
  })
})
```

- [ ] **Step 2: 테스트 실행 → FAIL 확인**

```bash
node --test test/phrases.test.js
```

Expected: 모듈 없음 오류

- [ ] **Step 3: 구현**

`src/shared/phrases.js` 파일을 새로 만든다:

```js
export const PHRASES = [
  '간장 공장 공장장은 강 공장장이고 된장 공장 공장장은 장 공장장이다',
  '저 분은 백 법학박사이고 이 분은 박 법학박사이다',
  '경찰청 철창살은 외철창살이고 검찰청 철창살도 외철창살이다',
  '내가 그린 기린 그림은 잘 그린 기린 그림이고 네가 그린 기린 그림은 못 그린 기린 그림이다',
  '앞집 팥죽은 붉은 팥 팥죽이고 뒷집 콩죽은 검은 콩 콩죽이다',
  '저기 저 뜀틀이 내가 뛸 뜀틀인가 내가 안 뛸 뜀틀인가',
  '한양 양장점 양장장은 서울 양장점 양장장보다 양장을 더 잘한다',
]

export function getRandomPhrase() {
  return PHRASES[Math.floor(Math.random() * PHRASES.length)]
}
```

- [ ] **Step 4: 테스트 PASS 확인**

```bash
node --test test/phrases.test.js
```

Expected: 전체 PASS

- [ ] **Step 5: 커밋**

```bash
git add src/shared/phrases.js test/phrases.test.js
git commit -m "feat: add Korean tongue twister phrases module"
```

---

## Task 3: gameSession.js 전면 재작성

**Files:**
- Modify: `src/server/gameSession.js`

- [ ] **Step 1: 파일 전체 교체**

`src/server/gameSession.js` 를 아래 내용으로 완전히 교체한다:

```js
import { scoreSimilarity, computeDamage, createPlayer } from '../shared/pronunciation.js'
import { getRandomPhrase } from '../shared/phrases.js'

const ROUND_MS = 10_000
const RESULT_MS = 2_000

export class GameSession {
  constructor(playerIds, sendFn) {
    this.ids = playerIds
    this.send = sendFn
    this.state = {
      phase: 'waiting',
      phrase: '',
      deadline: 0,
      submissions: {},
      players: Object.fromEntries(playerIds.map(id => [id, createPlayer()])),
      winner: null,
      lastRound: null,
    }
    this.roundTimer = null
  }

  opponentOf(id) {
    return this.ids[0] === id ? this.ids[1] : this.ids[0]
  }

  start() {
    this._startRound()
  }

  submitVoice(clientId, text) {
    if (this.state.phase !== 'round') return 0
    if (this.state.submissions[clientId]) return this.state.submissions[clientId].score
    const score = scoreSimilarity(this.state.phrase, text)
    const damage = computeDamage(score)
    this.state.submissions[clientId] = { text, score, damage }
    this._broadcastSnapshot()
    this._checkRoundEnd()
    return score
  }

  _startRound() {
    clearTimeout(this.roundTimer)
    this.state.phrase = getRandomPhrase()
    this.state.deadline = Date.now() + ROUND_MS
    this.state.submissions = {}
    this.state.phase = 'round'
    this._broadcastSnapshot()
    this.roundTimer = setTimeout(() => this._endRound(), ROUND_MS)
  }

  _checkRoundEnd() {
    const allSubmitted = this.ids.every(id => id in this.state.submissions)
    if (allSubmitted) {
      clearTimeout(this.roundTimer)
      this._endRound()
    }
  }

  _endRound() {
    const [idA, idB] = this.ids
    const scoreA = this.state.submissions[idA]?.score ?? 0
    const scoreB = this.state.submissions[idB]?.score ?? 0
    const dmgA = computeDamage(scoreA)
    const dmgB = computeDamage(scoreB)

    if (scoreA > scoreB) {
      this.state.players[idB].hp = Math.max(0, this.state.players[idB].hp - dmgA)
    } else if (scoreB > scoreA) {
      this.state.players[idA].hp = Math.max(0, this.state.players[idA].hp - dmgB)
    }

    this.state.lastRound = {
      phrase: this.state.phrase,
      results: {
        [idA]: {
          text: this.state.submissions[idA]?.text ?? '',
          score: scoreA,
          damage: scoreA > scoreB ? dmgA : 0,
        },
        [idB]: {
          text: this.state.submissions[idB]?.text ?? '',
          score: scoreB,
          damage: scoreB > scoreA ? dmgB : 0,
        },
      },
    }

    const dead = this.ids.find(id => this.state.players[id].hp <= 0)
    if (dead) {
      this.state.winner = this.ids.find(id => id !== dead)
      this.state.phase = 'ended'
      this._broadcastSnapshot()
      return
    }

    this._broadcastSnapshot()
    setTimeout(() => this._startRound(), RESULT_MS)
  }

  _broadcastSnapshot() {
    const snap = this._snapshot()
    for (const id of this.ids) this.send(id, snap)
  }

  _snapshot() {
    const { phase, phrase, deadline, players, winner, lastRound, submissions } = this.state
    return {
      type: 'state',
      phase,
      phrase,
      deadline,
      players: Object.fromEntries(
        Object.entries(players).map(([id, p]) => [id, {
          hp: p.hp,
          submitted: id in submissions,
        }])
      ),
      winner,
      lastRound,
    }
  }
}
```

- [ ] **Step 2: 문법 확인**

```bash
node -e "import('./src/server/gameSession.js').then(()=>console.log('ok'))"
```

Expected: `ok`

- [ ] **Step 3: 커밋**

```bash
git add src/server/gameSession.js
git commit -m "feat: rewrite gameSession as round-based pronunciation battle"
```

---

## Task 4: server.js 수정

**Files:**
- Modify: `src/server/server.js`

현재 server.js에서 세 곳을 변경한다.

- [ ] **Step 1: keywords.js import 제거**

파일 상단의 아래 줄을 삭제한다:

```js
import { parseIntent } from '../shared/keywords.js';
```

- [ ] **Step 2: join 핸들러에서 session.broadcast(null) → session.start()**

아래 줄을 찾아:

```js
      session.broadcast(null);
```

다음으로 교체한다:

```js
      session.start();
```

- [ ] **Step 3: action 핸들러 블록 제거**

아래 블록 전체를 삭제한다:

```js
    } else if (msg.type === 'action') {
      const session = sessions.get(ws.roomCode);
      if (session) session.handleIntent(clientId, msg.intent);
    }
```

- [ ] **Step 4: voice 핸들러 교체**

기존 voice 블록:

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
    }
```

를 다음으로 교체한다:

```js
    } else if (msg.type === 'voice') {
      try {
        const buf = Buffer.from(msg.audio, 'base64');
        const text = await recognize(buf);
        const session = sessions.get(ws.roomCode);
        const score = session ? session.submitVoice(clientId, text) : 0;
        send(clientId, { type: 'recognized', text, score });
      } catch (e) {
        send(clientId, { type: 'recognized', text: '', score: 0, error: 'stt_failed' });
      }
    }
```

- [ ] **Step 5: 문법 확인**

```bash
node -e "import('./src/server/server.js').then(()=>console.log('ok')).catch(e=>{console.error(e.message);process.exit(1)})"
```

Expected: `ok` 또는 포트 충돌 오류 (문법 오류가 아니면 OK)

- [ ] **Step 6: 커밋**

```bash
git add src/server/server.js
git commit -m "feat: update server voice handler, remove action handler"
```

---

## Task 5: input.js — ButtonInputSource 제거

**Files:**
- Modify: `public/input.js`

- [ ] **Step 1: ButtonInputSource 클래스 전체 삭제**

`public/input.js`에서 아래 블록 전체를 삭제한다:

```js
// onIntent(intent) 콜백으로 ActionIntent {kind, height} 방출
export class ButtonInputSource {
  constructor(rootEl, onIntent) {
    this.root = rootEl;
    this.onIntent = onIntent;
  }
  mount() {
    const groups = [
      { label: '공격 — 상대 HP 감소', kind: 'attack', lanes: ['high', 'mid', 'low'], names: ['상단', '중단', '하단'], kindLabel: '공격' },
      { label: '방어 — 같은 라인 막기', kind: 'defend', lanes: ['high', 'mid', 'low'], names: ['상단', '중단', '하단'], kindLabel: '방어' },
    ];
    for (const g of groups) {
      const lbl = document.createElement('div');
      lbl.className = 'group-label';
      lbl.style.marginBottom = '8px';
      lbl.textContent = g.label;
      this.root.appendChild(lbl);
      for (let i = 0; i < g.lanes.length; i++) {
        const b = document.createElement('button');
        b.innerHTML = `<span class="lane">${g.names[i]}</span><span class="kind">${g.kindLabel}</span>`;
        b.className = `act ${g.kind}`;
        const height = g.lanes[i], kind = g.kind;
        b.onclick = () => this.onIntent({ kind, height });
        this.root.appendChild(b);
      }
    }
  }
}
```

파일에 `VoiceInputSource` 클래스만 남는다.

- [ ] **Step 2: 커밋**

```bash
git add public/input.js
git commit -m "feat: remove ButtonInputSource, keep VoiceInputSource only"
```

---

## Task 6: index.html + style.css — 게임 UI 교체

**Files:**
- Modify: `public/index.html`
- Modify: `public/style.css`

- [ ] **Step 1: index.html 읽기**

```bash
cat public/index.html
```

- [ ] **Step 2: game-ui 내부의 전투 섹션 교체**

`id="game-ui"` 내부에서 HP 바 아래의 전투 관련 요소(controls, voice-btn, voice-text, judge-area 등)를 찾아 아래로 교체한다:

```html
<!-- 상대 HP -->
<div class="hp-row">
  <label>상대 HP</label>
  <progress id="opponent-hp" max="100" value="100"></progress>
  <span id="opponent-hp-value">100</span>
</div>

<!-- 발음 문장 + 타이머 -->
<div id="phrase-area">
  <p id="current-phrase"></p>
  <p id="timer-display">⏱ <span id="timer-seconds">10</span>초</p>
</div>

<!-- 직전 라운드 결과 -->
<div id="last-round-result" style="display:none">
  <p id="my-round-result"></p>
  <p id="opponent-round-result"></p>
</div>

<!-- 내 HP -->
<div class="hp-row">
  <label>내 HP</label>
  <progress id="my-hp" max="100" value="100"></progress>
  <span id="my-hp-value">100</span>
</div>

<!-- 음성 입력 -->
<div id="voice-area">
  <p id="voice-status"></p>
  <button id="voice-btn">🎤 발음하기</button>
</div>
```

기존 `<div id="controls">`, `<div id="judge-area">`, 기존 `<button id="voice-btn">`, `<p id="voice-text">` 등 전투 UI 요소가 있다면 모두 위 코드로 대체한다.

- [ ] **Step 3: style.css에 발음 게임 스타일 추가**

`public/style.css` 끝에 아래를 추가한다:

```css
#phrase-area {
  text-align: center;
  padding: 20px 16px;
  background: #1a1a2e;
  border-radius: 8px;
  margin: 12px 0;
}

#current-phrase {
  font-size: 1.25rem;
  font-weight: bold;
  color: #e0e0e0;
  line-height: 1.6;
  margin: 0 0 8px;
  word-break: keep-all;
}

#timer-display {
  font-size: 1.1rem;
  color: #f0ad4e;
  margin: 0;
}

#timer-display.urgent {
  color: #d9534f;
  font-weight: bold;
}

#last-round-result {
  text-align: center;
  padding: 6px 8px;
  font-size: 0.9rem;
  color: #aaa;
}

#voice-area {
  text-align: center;
  margin-top: 12px;
}

#voice-btn {
  width: 100%;
  padding: 16px;
  font-size: 1.2rem;
  background: #428bca;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  touch-action: none;
  min-height: 56px;
}

#voice-btn.recording {
  background: #d9534f;
}

#voice-btn:disabled {
  background: #555;
  cursor: not-allowed;
}

#voice-status {
  font-size: 0.9rem;
  color: #aaa;
  margin-bottom: 8px;
  min-height: 1.3em;
}

.hp-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
}

.hp-row progress {
  flex: 1;
  height: 12px;
}

.hp-row label {
  min-width: 48px;
  font-size: 0.85rem;
  color: #aaa;
}

.hp-row span {
  min-width: 32px;
  text-align: right;
  font-size: 0.9rem;
}
```

- [ ] **Step 4: 커밋**

```bash
git add public/index.html public/style.css
git commit -m "feat: update UI for pronunciation battle"
```

---

## Task 7: client.js 전면 재작성

**Files:**
- Modify: `public/client.js`

- [ ] **Step 1: 파일 전체를 아래로 교체**

`public/client.js` 를 아래 내용으로 완전히 교체한다:

```js
import { VoiceInputSource } from './input.js'

const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`)
let myId = null
let timerRAF = null

const roomUI           = document.getElementById('room-ui')
const lobbyEntry       = document.getElementById('lobby-entry')
const waitingSection   = document.getElementById('waiting-section')
const gameUI           = document.getElementById('game-ui')
const resultUI         = document.getElementById('result-ui')
const roomStatus       = document.getElementById('room-status')
const roomCode         = document.getElementById('room-code')
const reconnectOverlay = document.getElementById('reconnect-overlay')
const oppLeftOverlay   = document.getElementById('opp-left-overlay')

ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data)

  if (msg.type === 'welcome') {
    myId = msg.clientId

  } else if (msg.type === 'created') {
    lobbyEntry.hidden     = true
    waitingSection.hidden = false
    roomCode.textContent  = msg.code
    roomStatus.textContent = ''

  } else if (msg.type === 'joinFailed') {
    roomStatus.textContent = `참가 실패: ${msg.reason}`

  } else if (msg.type === 'start') {
    roomUI.hidden = true
    gameUI.hidden = false

    const voice = new VoiceInputSource(document.getElementById('voice-btn'), ws)
    voice.onPermissionDenied = () => {
      document.getElementById('voice-status').textContent =
        '⚠ 마이크 권한 필요 — 설정에서 허용해 주세요'
    }
    voice.mount()

  } else if (msg.type === 'state') {
    renderState(msg)

  } else if (msg.type === 'opponentLeft') {
    oppLeftOverlay.hidden = false
    document.getElementById('voice-btn').disabled = true

  } else if (msg.type === 'recognized') {
    const el = document.getElementById('voice-status')
    if (msg.error) {
      el.textContent = '인식 실패 — 다시 말해주세요'
    } else {
      el.textContent = `"${msg.text}" → ${msg.score}점`
    }
  }
}

ws.onclose = () => {
  if (!gameUI.hidden) {
    reconnectOverlay.hidden = false
    document.getElementById('voice-btn').disabled = true
  }
}

ws.onerror = ws.onclose

function renderState(snap) {
  const oppId = Object.keys(snap.players).find(id => id !== myId)
  const me  = snap.players[myId]
  const opp = snap.players[oppId]

  document.getElementById('my-hp').value             = me.hp
  document.getElementById('my-hp-value').textContent = me.hp
  document.getElementById('opponent-hp').value             = opp.hp
  document.getElementById('opponent-hp-value').textContent = opp.hp

  document.getElementById('current-phrase').textContent = snap.phrase

  const voiceBtn    = document.getElementById('voice-btn')
  const voiceStatus = document.getElementById('voice-status')

  if (snap.phase === 'round') {
    startTimerDisplay(snap.deadline)
    if (me.submitted) {
      voiceBtn.disabled        = true
      voiceStatus.textContent = '제출 완료 ✓ 상대 대기 중...'
    } else {
      voiceBtn.disabled = false
    }
  }

  if (snap.lastRound) {
    const lastRound = document.getElementById('last-round-result')
    lastRound.style.display = 'block'
    const myR  = snap.lastRound.results[myId]
    const oppR = snap.lastRound.results[oppId]
    document.getElementById('my-round-result').textContent =
      `나: ${myR.score}점${myR.damage > 0 ? ` (${myR.damage} 데미지)` : ''}`
    document.getElementById('opponent-round-result').textContent =
      `상대: ${oppR.score}점${oppR.damage > 0 ? ` (${oppR.damage} 데미지)` : ''}`
  }

  if (snap.winner) {
    showResult(snap.winner === myId)
  }
}

function startTimerDisplay(deadline) {
  cancelAnimationFrame(timerRAF)
  const el      = document.getElementById('timer-seconds')
  const display = document.getElementById('timer-display')
  function tick() {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
    el.textContent = remaining
    display.classList.toggle('urgent', remaining <= 3)
    if (remaining > 0) timerRAF = requestAnimationFrame(tick)
  }
  timerRAF = requestAnimationFrame(tick)
}

function showResult(won) {
  const verdict = document.getElementById('result-verdict')
  verdict.textContent = won ? '승리!' : '패배...'
  verdict.className   = 'res ' + (won ? 'win' : 'lose')
  gameUI.hidden   = true
  resultUI.hidden = false
}

document.getElementById('create-btn').onclick = () =>
  ws.send(JSON.stringify({ type: 'create' }))

document.getElementById('join-btn').onclick = () => {
  const code = document.getElementById('code-input').value.toUpperCase()
  ws.send(JSON.stringify({ type: 'join', code }))
}

document.getElementById('leave-btn').onclick          = () => location.reload()
document.getElementById('opp-left-lobby-btn').onclick = () => location.reload()
document.getElementById('result-lobby-btn').onclick   = () => location.reload()
document.getElementById('rematch-btn').onclick        = () => location.reload()
```

- [ ] **Step 2: 서버 실행 후 기본 흐름 확인**

```bash
npm start
```

브라우저 두 탭에서 `localhost:3000` 열기 → 방 생성·참가 → 문장과 타이머 표시 확인

- [ ] **Step 3: 커밋**

```bash
git add public/client.js
git commit -m "feat: rewrite client for pronunciation battle"
```

---

## Task 8: 구파일 제거 + 전체 테스트 통과

**Files:**
- Delete: `src/shared/combat.js`
- Delete: `src/shared/keywords.js`
- Delete: `test/combat.test.js`
- Delete: `test/keywords.test.js`

- [ ] **Step 1: 구파일 삭제**

```bash
rm src/shared/combat.js src/shared/keywords.js test/combat.test.js test/keywords.test.js
```

- [ ] **Step 2: 남아있는 구참조 확인**

```bash
grep -r "combat\|keywords\|parseIntent\|handleIntent\|resolveAttack" src/ public/ test/ --include="*.js"
```

출력이 있으면 해당 파일에서 참조를 제거한다.

- [ ] **Step 3: 전체 테스트 PASS 확인**

```bash
npm test
```

Expected: `pronunciation.test.js`, `phrases.test.js`, `room.test.js` 모두 PASS

- [ ] **Step 4: 최종 커밋**

```bash
git add -A
git commit -m "chore: remove old combat and keywords modules"
```
