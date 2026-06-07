import { VoiceInputSource } from './input.js'

const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`)
let myId = null
let timerRAF = null
let currentDeadline = 0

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
    voice.onRecordStart = () => {
      document.getElementById('voice-status').textContent = '녹음 중...'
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
      document.getElementById('my-round-result').textContent = `나: ${msg.score}점`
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
  if (!myId || !me || !opp) return

  document.getElementById('my-hp').value             = me.hp
  document.getElementById('my-hp-value').textContent = me.hp
  document.getElementById('opponent-hp').value             = opp.hp
  document.getElementById('opponent-hp-value').textContent = opp.hp

  document.getElementById('current-phrase').textContent = snap.phrase

  const voiceBtn    = document.getElementById('voice-btn')
  const voiceStatus = document.getElementById('voice-status')

  if (snap.phase === 'round') {
    const isNewRound = snap.deadline !== currentDeadline
    if (isNewRound) {
      startTimerDisplay(snap.deadline)
      voiceStatus.textContent = '🎤 버튼을 꾹 누르고 말하세요'
      document.getElementById('last-round-result').style.display = 'block'
      document.getElementById('my-round-result').textContent = '나: 녹음 중...'
      document.getElementById('opponent-round-result').textContent = '상대: 녹음 중...'
    }
    if (me.submitted) {
      voiceBtn.disabled = true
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
  currentDeadline = deadline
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
