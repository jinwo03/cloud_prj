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
