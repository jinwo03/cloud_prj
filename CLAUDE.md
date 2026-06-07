# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## 프로젝트 개요

음성(또는 버튼)으로 상·중·하단 공격·방어를 지시해 상대 HP를 0으로 만드는 실시간 2인 웹 전투 게임.

### 대상 사용자

웹 브라우저가 있는 두 명의 플레이어 — 각자 다른 기기(PC, 스마트폰)에서 동시 접속.

### 핵심 기능

| 기능 | 설명 |
|------|------|
| 방 매칭 | 4자리 코드를 공유해 두 기기를 연결 |
| 높이 기반 전투 | 상/중/하단 × 공격/방어 = 6가지 동작, 같은 높이만 막힘 |
| 버튼 입력 | 6개 버튼으로 즉시 동작 발동 (MVP·폴백) |
| 음성 입력 | 푸시투토크 → CLOVA STT → 키워드 매칭 → 동작 (Phase 5) |
| 실시간 동기화 | 서버 권위 판정 → StateSnapshot 브로드캐스트 |

---

## Ncloud 서비스와 역할

| 서비스 | 역할 |
|--------|------|
| **Server (VPC/Classic)** | Node.js WebSocket 권위 서버 호스팅, 포트 3000 |
| **CLOVA Speech (STT)** | 음성 오디오 → 한국어 텍스트 변환 (`/recog/v1/stt`) |
| **Nginx + Let's Encrypt** | HTTPS 종단 처리 — `getUserMedia` 마이크 허용에 필수 |

CLOVA 엔드포인트와 키는 `.env`로만 주입한다. 코드에 직접 쓰지 않는다.

---

## 핵심 명령어

```bash
# 서버 실행 (포트 3000)
npm start

# 전체 단위 테스트
npm test

# 특정 테스트 파일만
node --test test/combat.test.js
node --test test/keywords.test.js
node --test test/room.test.js

# 모듈 구문 확인 (서버 없이)
node -e "import('./src/server/gameSession.js').then(()=>console.log('ok'))"

# 의존성 설치
npm install
```

환경 변수: `.env.example`을 복사해 `.env`를 만들고 CLOVA 키를 채운다.

```
CLOVA_INVOKE_URL=https://...apigw.ntruss.com/recog/v1/stt
CLOVA_SECRET_KEY=your_secret_key_here
PORT=3000
```

---

## Claude Design 참고

### 주요 사용자

| 항목 | 내용 |
|------|------|
| 대상 | 웹 브라우저가 있는 두 플레이어, 각자 다른 기기(PC·스마트폰) |
| 기술 수준 | 게임 앱 사용 경험 있음, 복잡한 UI 설명 없이 바로 플레이 가능해야 함 |
| 주 환경 | 모바일 세로 화면 기준 설계, PC는 보조 |

### 첫 화면에서 바로 보여야 하는 것

| 우선순위 | 요소 |
|----------|------|
| 1 | "방 만들기" 버튼 (가장 크게) |
| 2 | 방 코드 입력 필드 + "참가" 버튼 |
| 3 | 게임 제목 |

로비 진입 즉시 3초 안에 방을 만들거나 참가할 수 있어야 한다.

### 입력 화면에 필요한 필드

| 화면 | 필드 | 비고 |
|------|------|------|
| 로비 | 방 코드 입력 (4자리 대문자) | 자동 대문자 변환 |
| 전투 | 동작 버튼 6개 (3×2 그리드) | 공격 3 + 방어 3 |
| 전투 | 🎤 음성 버튼 (푸시투토크) | 누르는 동안만 녹음 |

### 결과 화면에 필요한 정보

| 항목 | 표시 내용 |
|------|----------|
| 승패 | "승리!" 또는 "패배..." (크고 명확하게) |
| 최종 HP | 내 HP / 상대 HP 수치 |
| 액션 | "다시 하기" 버튼 (같은 상대와 재매칭) |

### 로딩·오류·빈 상태

| 상태 | 표시 방법 |
|------|----------|
| 상대 대기 중 | "상대를 기다리는 중..." + 방 코드 강조 표시 |
| WebSocket 재연결 | "연결 중..." 오버레이, 입력 버튼 비활성화 |
| 음성 인식 실패 | "다시 말해주세요" (인라인, 게임 중단 없음) |
| 마이크 권한 거부 | "마이크 권한 필요 — 버튼으로 플레이 가능" 안내 후 버튼 모드 유지 |
| 상대 연결 끊김 | "상대가 나갔습니다." + 로비로 돌아가기 버튼 |

### 모바일에서 가장 중요한 버튼

| 순위 | 버튼 | 최소 크기 |
|------|------|----------|
| 1 | 동작 버튼 6개 (전투 중) | 48×48 px 이상, 손가락 오조작 방지 간격 |
| 2 | 🎤 음성 버튼 | 전투 화면 하단 중앙, 단독 배치 |
| 3 | "방 만들기" / "참가" | 로비 화면 전체 너비 |

### 디자인 톤

- **컬러** — 공격 버튼: 빨강(`#d9534f`), 방어 버튼: 파랑(`#428bca`), 배경: 다크
- **레이아웃** — 내 정보(하단)·상대 정보(상단) 상하 대칭, 중앙에 판정 메시지
- **피드백** — 판정 메시지(명중!/막힘/쿨다운)는 1.4 rem 볼드, 1초 후 자동 소거

### 피해야 할 디자인

| 금지 항목 | 이유 |
|-----------|------|
| 과한 장식 (그라데이션·애니메이션 남용) | 전투 판정 피드백이 묻힘 |
| 낮은 명도 대비 (배경과 텍스트 색 유사) | 빠른 전투 중 가독성 저하 |
| 실제 데이터처럼 보이는 더미 개인정보 | 테스트 화면에서도 "홍길동", "010-xxxx" 등 사용 금지 — "Player A / Player B" 사용 |
| 버튼에 아이콘만 (텍스트 없음) | 첫 플레이어가 의미를 몰라 동작 못 함 |

---

## 아키텍처

### 데이터 흐름

```
[플레이어 A]                         [플레이어 B]
  InputSource                          InputSource
      ↓ ActionIntent                       ↓ ActionIntent
      ↓ (WebSocket)                        ↓ (WebSocket)
          ┌──────────────────────────────────┐
          │  권위 서버 (Naver Cloud)           │
          │  GameSession → CombatResolver    │
          │  HP 갱신 · 쿨다운 · 승패 판정     │
          └──────────────────────────────────┘
                  ↓ StateSnapshot broadcast
      ↓                                    ↓
  GameRenderer                         GameRenderer
```

**클라이언트는 절대 HP를 직접 수정하지 않는다.** 서버가 내려주는 `StateSnapshot`만 화면에 그린다.

### 핵심 데이터 구조

```js
ActionIntent  { kind: 'attack'|'defend', height: 'high'|'mid'|'low' }
PlayerState   { hp, currentAction: { kind, height, endsAt }, cooldowns: {} }
StateSnapshot { players: { [clientId]: PlayerState }, winner?, lastResult? }
```

### 입력 추상화

`InputSource` 인터페이스는 `ActionIntent`를 방출하기만 하면 된다.
- `ButtonInputSource` — 버튼 클릭 → ActionIntent (MVP / 폴백)
- `VoiceInputSource` — 푸시투토크 녹음 → base64 → 서버 → CLOVA STT → `parseIntent` → ActionIntent

게임·네트워크 코드는 입력 방식을 알지 못한다.

---

## 파일 구조와 책임

| 파일 | 책임 |
|------|------|
| `src/shared/combat.js` | 전투 판정 순수 함수: `resolveAttack`, `applyAction`, `canAct`, `createPlayer` |
| `src/shared/keywords.js` | 음성 텍스트 → `ActionIntent` 키워드 매칭: `parseIntent` |
| `src/server/server.js` | HTTP 정적 파일 서빙 + WebSocket 진입점, 메시지 라우팅 |
| `src/server/roomManager.js` | 4자리 코드로 방 생성·참가·삭제 (`RoomManager` 클래스) |
| `src/server/gameSession.js` | 경기별 권위 상태 보유 + 브로드캐스트 (`GameSession` 클래스) |
| `src/server/clova.js` | CLOVA STT HTTP 호출 래퍼: `recognize(audioBuffer)` |
| `public/client.js` | WebSocket 연결, 방 UI, 상태 렌더링 |
| `public/input.js` | `ButtonInputSource` / `VoiceInputSource` |
| `test/*.test.js` | `node:test` 기반 단위 테스트 |

> `combat.js`와 `keywords.js`는 브라우저·네트워크 의존이 없는 순수 함수다.
> 서버·클라이언트·테스트가 모두 import한다.

---

## 전투 규칙

6가지 동작 = 종류(공격/방어) × 높이(상/중/하)

| 판정 | 조건 |
|------|------|
| blocked | 방어 활성 중 + 방어 높이 == 공격 높이 |
| hit | 그 외 모든 경우 |

타이밍: 공격 활성 0.4 s / 쿨다운 0.8 s, 방어 활성 0.6 s / 쿨다운 1.0 s

---

## 음성 파이프라인 (Phase 5, 2단계)

```
[버튼 누름] → MediaRecorder 시작
[버튼 뗌]  → 녹음 종료 → base64 → { type:'voice', audio } → 서버
서버: recognize(buffer) → CLOVA → 텍스트 → parseIntent → ActionIntent
클라이언트: { type:'recognized', text, intent } 수신 → UI 피드백
```

**마이크(`getUserMedia`)는 HTTPS 필수.** localhost는 예외.

키워드 매칭 실패 시 동작을 내지 않고 "다시 말해주세요" 표시 — 게임은 계속 진행.

---

## WebSocket 메시지 프로토콜

| 방향 | type | 페이로드 |
|------|------|---------|
| C→S | `create` | — |
| S→C | `created` | `{ code }` |
| C→S | `join` | `{ code }` |
| S→C | `joinFailed` | `{ reason }` |
| S→C | `start` | `{ players: [idA, idB] }` |
| C→S | `action` | `{ intent: ActionIntent }` |
| C→S | `voice` | `{ audio: base64 }` |
| S→C | `state` | `StateSnapshot` |
| S→C | `recognized` | `{ text, intent\|null, error? }` |
| S→C | `opponentLeft` | — |

---

## Sub Agent 호출 규칙

`.claude/agents/README.md`에 전체 가이드가 있다. 요약:

| 상황 | 호출 에이전트 |
|------|-------------|
| Phase 1 — 전투 순수 로직 TDD | `combat-tester` |
| Phase 2–3 — WebSocket 서버·클라이언트 구현 | `server-builder` |
| Phase 5 — CLOVA STT + 푸시투토크 연동 | `clova-connector` |
| 두 기기 HP 불일치 등 동기화 버그 분석 | `sync-verifier` (수정 없음, 분석만) |

**규칙:**
- 에이전트는 자신의 Phase 파일만 생성·수정한다. 다른 Phase 파일에 손대지 않는다.
- `sync-verifier`는 코드를 수정하지 않는다. 원인과 수정 제안만 출력한다.
- 에이전트 작업 전에 `npm test` PASS 여부를 먼저 확인한다.

---

## 요청 말투별 작업 규칙

| 말투 | Claude 행동 |
|------|------------|
| "가볍게 봐줘", "오탈자만 봐줘" | 메인 Claude 혼자 확인, 에이전트 호출 없음 |
| "반영해줘", "한 화면 수정해줘" | 파일 먼저 읽고 → 작은 수정 계획 → 진행 |
| "회의해줘", "토론해줘", "깊게 검토해줘" | 필요한 역할만 2–5개 선택해 의견 수렴 |
| "서버", "배포", "보안", "비밀값" 포함 | 바로 수정하지 않음 → 점검표와 계획 먼저 작성 |

**공통 규칙:**
- 외부 확인이 필요한 내용은 `/mcp`와 `/skills`를 먼저 확인한다.
- 확인 도구가 없으면 추정하지 말고 "확인이 필요함"을 명시한다.
- 모든 역할을 자동으로 부르지 않는다. 요청에 맞는 2–5개 역할만 고른다.

---

## 서버 반영 규칙

1. SSH 또는 배포 관련 요청은 반드시 계획부터 시작한다.
2. 서버 주소, 계정명, 키 경로, 비밀번호, API 키는 이 파일에 직접 쓰지 않는다.
3. 먼저 `SERVER_RUNBOOK.md`에 실행 위치, 포트, 환경변수, 실행 명령, 롤백 방법을 정리한다.
4. 실제 반영 전에 아래 세 가지를 확인한다.
5. 서버에서 명령을 실행하기 전에 어떤 명령을 왜 실행하는지 사용자에게 설명한다.

**반영 전 확인 항목:**
- [ ] 로컬 실행 정상 (`npm test` 전체 PASS, `npm start` 기동 확인)
- [ ] 비밀값 노출 검사 (`.env`가 `.gitignore`에 포함, 코드에 키 하드코딩 없음)
- [ ] 발표 데모 흐름 확인 (방 생성 → 참가 → 전투 → 승패 전 과정 동작)

서버 접속 정보와 실행 절차는 `SERVER_RUNBOOK.md`를 참조한다.

---

## 구현 단계 요약

| Phase | 완료 기준 |
|-------|---------|
| 1 — 전투 로직 | `npm test` 전체 PASS (combat + keywords + room) |
| 2 — WebSocket 서버 + 방 | 두 탭에서 방 생성·참가 + 버튼으로 HP 감소 확인 |
| 3 — 클라이언트 | 두 탭 HP 항상 일치, 막힘/명중 규칙대로 동작 |
| 4 — 배포 + HTTPS | 다른 기기 2대에서 https URL로 전투 |
| 5 — 음성 입력 | 🎤 버튼 + CLOVA STT → ActionIntent → 동작 발동 |

**Phase 1–3 완료 = 과제 성공 기준.** 음성(Phase 5)은 가산점.

범위 축소 우선순위: ① 음성 제거 → ② 반실시간 → ③ 6동작→3동작

---

## 금지사항

다음 항목은 코드·설정 파일·커밋에 절대 포함하지 않는다.

| 금지 항목 | 대신 사용할 것 |
|-----------|--------------|
| CLOVA_SECRET_KEY 실제 값 | `.env` 파일 (`.gitignore`에 포함) |
| SSH 개인키 (`.pem`, `id_rsa`) | 서버 로컬 저장 또는 비밀관리 서비스 |
| Ncloud Access Key / Secret Key | `.env` 또는 환경변수 |
| 실제 사용자 개인정보 | 테스트용 더미 데이터 사용 |
| 실제 금융·결제 데이터 | 해당 없음 (이 프로젝트 범위 외) |

클라이언트 코드(`public/`)는 브라우저에 노출된다. 서버 키·토큰을 `public/` 아래 어떤 파일에도 쓰지 않는다.

---

## 설계 문서 위치

- 상세 설계: `docs/superpowers/specs/2026-05-31-voice-battle-game-design.md`
- 구현 계획: `docs/superpowers/plans/2026-05-31-voice-battle-game-plan.md`
