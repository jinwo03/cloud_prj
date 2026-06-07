# 발음·배틀

> 발음 정확도로 상대 HP를 0으로 만드는 실시간 2인 웹 대전 게임

🔗 **데모:** https://voicecheck.chris-cloud.com  
📦 **소스코드:** https://github.com/jinwo03/cloud_prj

---

## 소개

어려운 한국어 발음 문장을 실시간으로 겨루는 대전 게임입니다.  
두 명이 각자 다른 기기에서 URL 하나로 접속해, 같은 문장을 읽어 발음 정확도로 상대 HP를 깎습니다.  
앱 설치 없이 Chrome 브라우저만 있으면 즉시 시작할 수 있습니다.

---

## 기술 스택

| 분류 | 기술 |
|------|------|
| 런타임 | Node.js 18+ |
| 실시간 통신 | WebSocket (ws 라이브러리) |
| AI 음성 인식 | **CLOVA Speech STT** (한국어 특화, webm 포맷 지원) |
| 클라우드 서버 | **Ncloud Windows Server** (WebSocket 권위 서버) |
| HTTPS / 리버스 프록시 | **Nginx + Let's Encrypt** (마이크 권한용 HTTPS 필수) |
| 유사도 계산 | Levenshtein 편집 거리 기반 → `(1 − editDist / maxLen) × 100` |

---

## 핵심 흐름

```
🎤 음성 입력
  → MediaRecorder (audio/webm) → base64 → WebSocket
  → 서버 → CLOVA Speech STT → 한국어 텍스트
  → Levenshtein 유사도 0–100점
  → score × 0.2 = 상대 HP 데미지
  → StateSnapshot broadcast → 두 클라이언트 동시 동기화
```

---

## 로컬 실행

```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 설정
cp .env.example .env
# .env 파일을 열어 CLOVA_SECRET_KEY, CLOVA_INVOKE_URL 입력

# 3. 서버 시작
npm start
# → http://localhost:3000
```

두 개의 브라우저 탭(또는 두 기기)에서 열어  
한쪽은 **"방 만들기"**, 다른 쪽은 코드 입력 후 **"참가"** 클릭.

### 환경변수 (.env.example)

```
CLOVA_SECRET_KEY=your_secret_key_here
CLOVA_INVOKE_URL=https://naveropenapi.apigw.ntruss.com/...
PORT=3000
```

---

## 테스트

```bash
npm test
```

| 테스트 파일 | 커버 기능 |
|---|---|
| `pronunciation.test.js` | 유사도 계산, 데미지 공식 |
| `phrases.test.js` | 랜덤 문장 반환 |
| `room.test.js` | 방 생성·참가·거부 |
| `integration.test.js` | 두 클라이언트 동기화 |

**결과: 18 PASS / 실패 0건** (2026-06-07 기준)

---

## 폴더 구조

```
src/server/
  server.js        # WebSocket 권위 서버
  gameSession.js   # 방·라운드 상태 관리
  clova.js         # CLOVA STT 래퍼

src/shared/
  pronunciation.js # 유사도·데미지 계산
  phrases.js       # 랜덤 발음 문장 목록

public/
  client.js        # WebSocket 클라이언트
  input.js         # MediaRecorder 제어
  index.html

test/
  pronunciation.test.js
  phrases.test.js
  room.test.js
  integration.test.js
```

---

## Ncloud 배포

1. Windows Server 인스턴스에 Node.js 18+ 설치
2. 코드 업로드 후 `npm install --production`
3. 방화벽에서 443, 3000 포트 개방
4. Nginx 설치 → Let's Encrypt 인증서 발급 → 443→3000 프록시 설정
5. `.env`에 CLOVA STT 키 입력
6. `npm start` (pm2 데몬화 권장: `pm2 start src/server/server.js`)

> **HTTPS 필수:** `getUserMedia()` (마이크 접근)는 HTTPS 또는 localhost 환경에서만 동작합니다.

---

## 현재 한계

- **Chrome 전용** — Safari, Firefox는 MediaRecorder 포맷 미지원
- **2인 고정** — 관전 모드, 3인 이상 대전 미지원
- **서버 재시작 시 게임 소멸** — 인메모리 상태 관리 (DB 미사용)

---

## 개선 방향

- [ ] Safari / Firefox 지원 (MediaRecorder 포맷 분기 처리)
- [ ] pm2 자동 재시작 설정 (무중단 운영)
- [ ] 랭킹 / 전적 기록 (DB 연동)

---

## 오류 수정 기록

배포 과정에서 발생한 주요 오류와 해결 방법입니다.

| 오류 | 원인 | 해결 |
|------|------|------|
| `undefined?lang=Kor` | `.env` 미로딩 | `--env-file=.env` 옵션 추가 |
| CLOVA 400 포맷 오류 | `format` 파라미터 누락 | `&format=webm` 추가 |
| CLOVA 400 Too Short | 너무 짧은 녹음 | 푸시투토크 홀드 방식으로 UX 개선 |
| `EADDRINUSE :3000` | 기존 프로세스 잔존 | `Stop-Process` 후 재시작 |
| Nginx BOM 오류 | PowerShell UTF-8 BOM | `Out-File -Encoding ASCII` |
| 양쪽 HP 불일치 | 클라이언트가 HP 직접 수정 | StateSnapshot 단방향 구조로 변경 |

---

## 작성자

현진우 · Day 8 최종 프로젝트 · 2026-06-07
