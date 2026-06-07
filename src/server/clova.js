// CLOVA Speech-to-Text 연동 모듈
// 정확한 엔드포인트·헤더는 Naver Cloud 콘솔에서 확인 후 .env에 설정할 것.
// recognize()로 격리되어 있으므로 엔드포인트 변경 시 이 파일만 수정하면 됨.

// 오디오 버퍼(Buffer)를 CLOVA STT로 보내 텍스트 반환
export async function recognize(audioBuffer) {
  const url = `${process.env.CLOVA_INVOKE_URL}?lang=Kor&format=webm`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-CLOVASPEECH-API-KEY': process.env.CLOVA_SECRET_KEY,
      'Content-Type': 'application/octet-stream',
    },
    body: audioBuffer,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`CLOVA error ${res.status}:`, body);
    throw new Error(`CLOVA ${res.status}`);
  }
  const data = await res.json();
  console.log('CLOVA result:', data);
  return data.text ?? '';
}
