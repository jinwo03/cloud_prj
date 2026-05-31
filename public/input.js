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
