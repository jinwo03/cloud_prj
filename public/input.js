// 푸시투토크: 버튼 누르는 동안만 녹음 → 떼면 서버로 전송
export class VoiceInputSource {
  constructor(buttonEl, ws) {
    this.button = buttonEl;
    this.ws = ws;
    this.recorder = null;
    this.chunks = [];
    this.stream = null;
    this.onPermissionDenied = null;
  }

  mount() {
    const start = async () => {
      try {
        if (!this.stream) {
          this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        this.chunks = [];
        this.recorder = new MediaRecorder(this.stream);
        this.recorder.ondataavailable = (e) => this.chunks.push(e.data);
        this.recorder.onstop = () => { this.button.classList.remove('recording'); this.send(); };
        this.recorder.start();
        this.button.classList.add('recording');
      } catch (err) {
        this.onPermissionDenied?.(err?.name);
      }
    };
    const stop = () => { if (this.recorder?.state === 'recording') this.recorder.stop(); };

    this.button.onmousedown = () => { this.onRecordStart?.(); start(); };
    this.button.onmouseup = stop;
    this.button.ontouchstart = (e) => { e.preventDefault(); this.onRecordStart?.(); start(); };
    this.button.ontouchend = (e) => { e.preventDefault(); stop(); };
  }

  async send() {
    const blob = new Blob(this.chunks, { type: 'audio/webm' });
    const buf = await blob.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    this.ws.send(JSON.stringify({ type: 'voice', audio: base64 }));
  }
}
