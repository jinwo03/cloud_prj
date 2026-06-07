# PPT_EVIDENCE.md — Day 8 발표 자료 정리

---

## 1. 프로젝트 한 줄 설명

> **발음 정확도로 상대 HP를 0으로 만드는 실시간 2인 웹 대전 게임 — 발음·배틀**

---

## 2. 대상 사용자와 문제

| 항목 | 내용 |
|------|------|
| 대상 | 웹 브라우저가 있는 두 명의 플레이어 (각자 다른 기기) |
| 환경 | 앱 설치 없이 URL 하나로 접속 — PC, 스마트폰 모두 동작 |
| 문제 | 발음 연습을 혼자 하면 재미없고 동기 부여가 어렵다 |
| 해결 | 상대방과 같은 문장을 동시에 읽어 발음 정확도를 겨루는 실시간 대전 |

---

## 3. 실제 동작하는 MVP 주요 기능 흐름

```
1. 로비 접속
   → 방 만들기 → 4자리 코드 발급
   → 상대가 코드 입력 후 참가 → 자동 게임 시작

2. 라운드 진행 (10초)
   → 서버가 랜덤 한국어 발음 문장 제시 (간장 공장 공장장... 등 7종)
   → 두 플레이어 각자 🎤 버튼 누르고 문장 읽기

3. 점수 계산
   → 음성 → CLOVA STT → 텍스트
   → Levenshtein 거리 기반 유사도 점수 (0~100점)
   → 높은 점수가 낮은 점수에 데미지

4. HP 감소 → 다음 라운드 반복
   → HP 0이 되면 승패 판정 → 결과 화면
```

---

## 4. AI 기능의 입력과 출력

| 구분 | 내용 |
|------|------|
| AI 서비스 | Naver Cloud CLOVA Speech Recognition |
| 입력 | 브라우저 MediaRecorder → webm 오디오 → base64 → 서버에서 Buffer 변환 |
| API 호출 | `POST /recog/v1/stt?lang=Kor&format=webm` + `X-CLOVASPEECH-API-KEY` 헤더 |
| 출력 | 한국어 텍스트 (`data.text`) |
| 점수 계산 | `scoreSimilarity(목표문장, 인식텍스트)` — Levenshtein 거리 기반 0~100점 반환 |
| 실패 처리 | STT 오류 시 "인식 실패 — 다시 말해주세요" 표시, 게임 계속 진행 |

**점수 공식:**
```
score = round((1 - levenshtein(target, result) / max(len(target), len(result))) × 100)
damage = max(0, round(score × 0.2))
```

---

## 5. 사용한 Ncloud 서비스와 이유

| 서비스 | 역할 | 선택 이유 |
|--------|------|----------|
| **Ncloud Windows Server** | Node.js WebSocket 권위 서버 호스팅 (포트 3000) | 실시간 게임 상태 동기화, 서버 권위 판정 |
| **CLOVA Speech (STT)** | 음성 오디오 → 한국어 텍스트 변환 | 한국어 발음 인식에 특화, Ncloud 네이티브 연동 |
| **Nginx + Let's Encrypt** | HTTPS 종단 처리 | `getUserMedia` 마이크 접근은 HTTPS 필수 |

---

## 6. 데모 화면 목록

| 화면 | 주요 요소 |
|------|----------|
| **로비** | "방 만들기" 버튼, 4자리 코드 입력 필드, "참가" 버튼 |
| **대기** | 스피너 애니메이션, 방 코드 강조 박스, "상대를 기다리는 중…" |
| **전투** | 상대 HP바, 발음 문장, ⏱ 10초 타이머, 직전 라운드 점수(나/상대), 내 HP바, 🎤 발음하기 버튼 |
| **결과** | "승리!" / "패배..." 텍스트, 최종 HP, "같은 상대와 다시 하기" / "로비로 나가기" 버튼 |

---

## 7. 테스트 결과와 오류 수정 기록

### 자동 테스트

| 파일 | 커버 기능 |
|------|----------|
| `test/pronunciation.test.js` | `scoreSimilarity` 유사도 계산, `computeDamage` 데미지 |
| `test/phrases.test.js` | `getRandomPhrase` 랜덤 문장 반환 |
| `test/room.test.js` | 방 생성·참가·만석·없는 코드 거부 |
| `test/integration.test.js` | 두 클라이언트 동기화 통합 테스트 |

**실행 결과:** `npm test` → **18개 PASS, 실패 0건** (2026-06-07 확인)

### 오류 수정 기록 (이번 세션)

| 오류 | 원인 | 수정 |
|------|------|------|
| `Failed to parse URL from undefined?lang=Kor` | `package.json` start 스크립트에 `.env` 로드 없음 | `node --env-file=.env src/server/server.js`로 변경 |
| `CLOVA 400 "Failed to import the target file"` | CLOVA에 오디오 포맷 미전달 | URL에 `&format=webm` 추가 |
| `CLOVA 400 "Too Short Sound Data"` | 버튼 탭(즉시 뗌)으로 너무 짧은 녹음 | 푸시투토크 홀드 방식 안내 |
| `EADDRINUSE :3000` | 이전 서버 프로세스 잔존 | `Stop-Process -Id [PID] -Force` |
| Nginx `unknown directive ï»¿worker_processes"` | PowerShell `Set-Content -Encoding utf8` BOM 삽입 | `Out-File -Encoding ASCII` 또는 `[System.IO.File]::WriteAllText` 사용 |

---

## 8. README 또는 사용 방법 문서 상태

| 항목 | 상태 |
|------|------|
| `README.md` | 있음. 로컬 실행·테스트·배포·사용법·구조 포함 |
| 주의 | README가 이전 버전(combat/keywords 기반)으로 작성됨 — 현재는 발음 배틀 게임으로 변경됨 |
| `FUNCTION_TEST_PLAN.md` | 14개 시나리오 상세 테스트 계획 포함 |
| `.env.example` | CLOVA 키 설정 예시 포함 |

---

## 9. 발표에서 빼야 할 민감정보

| 항목 | 이유 |
|------|------|
| `.env` 파일 내용 전체 | `CLOVA_SECRET_KEY` 실제 값 포함 |
| Ncloud 콘솔 화면 | Access Key / Secret Key 노출 위험 |
| 서버 IP | 직접 공격 대상이 될 수 있음 |
| SSH 개인키, PEM 파일 경로 | 서버 접근 경로 노출 |
| Ncloud 계정 정보 | 해당 없음 (화면 공유 시 주의) |

**데모 시 안전한 표시 방법:**
- 도메인 `voicecheck.chris-cloud.com` 은 표시 가능
- `.env` 파일은 닫아두고 `.env.example` 만 열기
- 테스트 플레이어명은 "Player A / Player B" 사용
