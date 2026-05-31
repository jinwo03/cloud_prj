import { ButtonInputSource, VoiceInputSource } from './input.js';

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
    const voice = new VoiceInputSource(document.getElementById('voice-btn'), ws);
    voice.mount().catch(() => {
      document.getElementById('voice-text').textContent = '마이크 권한이 필요합니다 (버튼으로 플레이 가능)';
    });
  } else if (msg.type === 'state') {
    render(msg);
  } else if (msg.type === 'opponentLeft') {
    resultMsg.textContent = '상대가 나갔습니다.';
  } else if (msg.type === 'recognized') {
    document.getElementById('voice-text').textContent =
      msg.intent ? `"${msg.text}" → ${msg.intent.kind}/${msg.intent.height}` : `"${msg.text}" (다시 말해주세요)`;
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
