# 발음 정확도 전투 게임 설계

**날짜:** 2026-06-07  
**대상 프로젝트:** p46 실시간 웹 전투 게임  
**변경 범위:** 기존 공격·방어·높이 전투 시스템 → 발음 정확도 기반 대결로 전면 교체

---

## 1. 개요

두 플레이어가 같은 한국어 발음 테스트 문장을 동시에 받고, 10초 안에 🎤 버튼을 눌러 발음한다. CLOVA STT로 변환된 텍스트와 목표 문장의 유사도(정확도)를 비교해 더 높은 쪽이 상대에게 데미지를 준다. HP가 먼저 0이 되는 쪽이 패배한다.

---

## 2. 게임 흐름

### 라운드 흐름

1. 서버가 `phrases.js` 목록에서 랜덤 문장을 선택
2. 두 플레이어에게 동시 전송 (문장 + 타이머 deadline)
3. 각 플레이어가 10초 내에 🎤 버튼을 눌러 발음 제출
4. 타이머 만료 또는 둘 다 제출 시 라운드 종료
5. 서버가 정확도 계산 → 데미지 적용 → StateSnapshot 브로드캐스트
6. 2초간 결과 표시 (STT 결과 + 점수 + 데미지) → 다음 라운드

### 엣지 케이스

| 상황 | 처리 |
|------|------|
| 한 명만 제출 | 제출자만 정확도 계산, 미제출자 0점 |
| 둘 다 미제출 | 노 데미지, 다음 라운드 진행 |
| 동점 | 데미지 없음 (무승부 라운드) |
| 마이크 권한 없음 | "마이크 권한이 필요합니다" 안내 |

---

## 3. 핵심 규칙

- **HP:** 100 (기존 유지)
- **데미지:** `Math.round(정확도 × 0.2)` → 최대 20/라운드
- **라운드 타이머:** 10초
- **결과 표시:** 2초 후 자동으로 다음 라운드
- **승리 조건:** 상대 HP를 0 이하로 만들기

100% 정확도로 5라운드면 KO. 평균 80% 정확도 기준 약 7~8라운드.

---

## 4. 정확도 계산

```js
// src/shared/pronunciation.js
function scoreSimilarity(target, result) {
  const t = target.replace(/\s+/g, '').trim()
  const r = result.replace(/\s+/g, '').trim()
  const dist = levenshtein(t, r)
  return Math.round((1 - dist / Math.max(t.length, r.length)) * 100)
}

function computeDamage(score) {
  return Math.round(score * 0.2)
}
```

공백 제거 후 비교하는 이유: CLOVA STT가 띄어쓰기를 다르게 인식할 수 있음.

---

## 5. 데이터 구조

### 서버 내부 상태

```js
PlayerState { hp: number }

Submission  { text: string, score: number, damage: number }

GameState {
  phase: 'waiting' | 'round' | 'ended',
  phrase: string,
  deadline: number,
  submissions: { [clientId]: Submission },
  players: { [clientId]: PlayerState },
  winner: clientId | null
}
```

### 클라이언트 StateSnapshot

```js
{
  phase: 'waiting' | 'round' | 'ended',
  phrase: string,
  deadline: number,
  players: {
    [clientId]: { hp: number, submitted: boolean }
  },
  winner: clientId | null,
  lastRound: {
    phrase: string,
    results: { [clientId]: { text: string, score: number, damage: number } }
  } | null
}
```

---

## 6. WebSocket 메시지 프로토콜

| 방향 | type | 페이로드 | 변경 |
|------|------|---------|------|
| S→C | `start` | `{ players: [idA, idB], phrase, deadline }` | phrase, deadline 추가 |
| C→S | `voice` | `{ audio: base64 }` | 변경 없음 |
| S→C | `recognized` | `{ text, score }` | intent 대신 score 반환 |
| S→C | `state` | StateSnapshot | 새 구조 |
| C→S | `action` | — | **제거** |

---

## 7. 아키텍처 변경 범위

### 삭제

| 파일 | 이유 |
|------|------|
| `src/shared/combat.js` | 전투 로직 전면 교체 |
| `src/shared/keywords.js` | 음성→ActionIntent 매핑 불필요 |

### 신규 생성

| 파일 | 역할 |
|------|------|
| `src/shared/pronunciation.js` | `scoreSimilarity`, `computeDamage`, `createPlayer`, Levenshtein 구현 |
| `src/shared/phrases.js` | 한국어 발음 테스트 문장 목록, `getRandomPhrase()` |

### 수정

| 파일 | 변경 내용 |
|------|-----------|
| `src/server/gameSession.js` | 라운드 기반 상태 머신으로 전면 재작성 |
| `public/client.js` | 문장·타이머·점수 렌더링으로 UI 교체 |
| `public/input.js` | `ButtonInputSource` 제거, `VoiceInputSource`만 유지 |
| `public/index.html` | 새 UI 구조에 맞춰 수정 |
| `public/style.css` | 발음 게임 UI 스타일 |
| `test/combat.test.js` | `pronunciation.js` 테스트로 재작성 |
| `test/keywords.test.js` | `phrases.js` 테스트로 재작성 |

### 유지

| 파일 | 이유 |
|------|------|
| `src/server/clova.js` | STT 래퍼 그대로 재사용 |
| `src/server/server.js` | WebSocket 진입점 변경 없음 |
| `src/server/roomManager.js` | 방 매칭 로직 변경 없음 |
| `test/room.test.js` | 방 로직 그대로 |

---

## 8. UI 레이아웃 (전투 화면)

```
┌─────────────────────────┐
│  상대 HP ████░░░░  60   │
├─────────────────────────┤
│                         │
│  [발음할 문장]           │
│  간장 공장 공장장은      │
│  강 공장장이고...        │
│                         │
│       ⏱ 07초            │
│                         │
│  [직전 라운드 결과]      │
│  나: 82점(-16) 상대:65점 │
│                         │
├─────────────────────────┤
│  내 HP   ████████  80   │
│                         │
│       [🎤 발음하기]      │
└─────────────────────────┘
```

**상태별 피드백:**
- 제출 완료: "제출 완료 ✓" + "상대 대기 중..."
- 타이머 종료: 2초간 결과 표시 (STT 결과 + 점수 + 데미지)
- 미제출 경고 없음 (자동으로 0점 처리)

---

## 9. 발음 테스트 문장 목록 (초기)

```
간장 공장 공장장은 강 공장장이고 된장 공장 공장장은 장 공장장이다
저 분은 백 법학박사이고 이 분은 박 법학박사이다
경찰청 철창살은 외철창살이고 검찰청 철창살도 외철창살이다
내가 그린 기린 그림은 잘 그린 기린 그림이고 네가 그린 기린 그림은 못 그린 기린 그림이다
앞집 팥죽은 붉은 팥 팥죽이고 뒷집 콩죽은 검은 콩 콩죽이다
```

---

## 10. 미결 사항

없음. 모든 요구사항 확정.
