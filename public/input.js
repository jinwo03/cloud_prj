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
