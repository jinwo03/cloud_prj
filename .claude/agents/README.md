# .claude/agents — 음성 전투 게임 Sub Agent 가이드

## 에이전트 목록

| 파일 | name | 언제 호출하는가 |
|------|------|----------------|
| `combat-tester.md` | combat-tester | Phase 1 — combat.js·keywords.js TDD 구현 시 |
| `server-builder.md` | server-builder | Phase 2–3 — WebSocket 서버·방·게임세션 구현 시 |
| `clova-connector.md` | clova-connector | Phase 5 — CLOVA STT + 푸시투토크 연동 시 |
| `sync-verifier.md` | sync-verifier | 두 기기 상태 불일치·동기화 버그 디버깅 시 |

---

## 호출 방법

```bash
# Claude Code 에서 에이전트 목록 확인
/agents

# 특정 에이전트 직접 호출 (예)
Use the combat-tester agent to implement Phase 1.
```

또는 프롬프트에 에이전트 이름을 명시한다:

```
@combat-tester combat.js의 resolveAttack과 canAct를 TDD로 구현해줘.
@server-builder roomManager.js와 gameSession.js를 구현하고 두 탭 연결을 검증해줘.
```

---

## 권장 사용 흐름

```
Phase 1  →  combat-tester   (전투 순수 로직 TDD, npm test PASS)
Phase 2  →  server-builder  (WebSocket 서버 + 방 매칭)
Phase 3  →  server-builder  (클라이언트 + 두 탭 동기화 검증)
           └─ 불일치 발생 시 → sync-verifier (원인 분석)
Phase 4  →  (배포·HTTPS — 에이전트 없이 README 절차 따름)
Phase 5  →  clova-connector (CLOVA STT + 푸시투토크)
           └─ 동기화 재확인 → sync-verifier
```

각 에이전트는 이전 단계 결과물이 있으면 자동으로 읽는다.

---

## 에이전트 도구 제한

| 에이전트 | 허용 도구 | 비고 |
|----------|-----------|------|
| combat-tester | Read, Write, Edit, Bash | 테스트 실행 포함 |
| server-builder | Read, Write, Edit, Bash | 서버 기동 포함 |
| clova-connector | Read, Write, Edit, Bash | 환경변수 필요 |
| sync-verifier | Read, Grep, Bash | **수정 없음**, 분석만 |

---

## 성공 기준 요약

| Phase | 기준 |
|-------|------|
| 1 | `npm test` 전체 PASS |
| 2–3 | 두 탭 HP 항상 일치, 막힘/명중 규칙대로 동작 |
| 4 | 다른 기기 2대에서 https URL 전투 |
| 5 | 음성 → ActionIntent → HP 감소, 인식 실패 시 게임 계속 |

**Phase 3 완료 = 과제 성공 기준.** Phase 5는 가산점.
