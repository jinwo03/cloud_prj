# DESIGN_HANDOFF — 실시간 음성 전투 게임

근거 문서: `DESIGN_BRIEF.md` · `DESIGN_QA.md`
대상 파일: `public/index.html` · `public/style.css` · `public/client.js`
작성일: 2026-06-06

---

## 반영할 화면

| 순서 | 화면 | 현재 상태 | 변경 방향 |
|------|------|----------|----------|
| 1 | 로비 | `#room-ui` 존재, 스타일 없음 | 버튼 위계 CSS 추가 |
| 2 | 대기 | `p#room-status` 텍스트만 | 방코드 강조 박스 + 스피너로 교체 |
| 3 | 전투 | `#game-ui` 존재, 기본 스타일 | 레이아웃 정비 (상단 상대 / 하단 나) |
| 4 | 결과 | `#result-msg` 텍스트만 | 독립 상태로 분리, 요약/근거/버튼 카드 추가 |
| 5 | 재연결 오버레이 | 없음 | WebSocket 재연결 시 블러 오버레이 |
| 6 | 음성 실패 인라인 | `#voice-text` 평문 | 토스트 스타일 적용 |
| 7 | 마이크 권한 거부 | catch에서 평문 | 토스트 + 버튼 모드 안내 |
| 8 | 상대 연결 끊김 | `resultMsg` 텍스트만 | 오버레이 + "로비로 돌아가기" 버튼 |

---

## 반영할 컴포넌트

| 컴포넌트 | 출처 | 반영 방법 |
|---------|------|---------|
| PlayerPanel (HP바 + 이름 + 아바타) | `screens.jsx` | `#my-hp` / `#opp-hp` 영역을 `.pl` 구조로 교체 |
| ActionGrid (3×2 버튼) | `screens.jsx` | 기존 `#controls` JS 주입 로직에 `.act.atk` / `.act.def` CSS 적용 |
| 방코드 강조 박스 | `screens.jsx` | `created` 메시지 수신 시 `#room-status`를 강조 박스로 교체 |
| 대기 스피너 | `screens.jsx` | CSS `@keyframes spin` + `.spinner` 클래스 |
| 판정 메시지 (.judge) | `screens.jsx` | 기존 `#result-msg`를 `.judge .big` + `.judge .sub` 구조로 교체 |
| 결과 카드 (요약/근거/행동) | `screens.jsx` | `winner` 수신 시 전투 UI 숨기고 결과 UI 표시 |
| 재연결 오버레이 | `screens.jsx` | `.overlay` + `.spinner` — WS `onclose`·`onerror`에서 표시 |
| 인라인 토스트 (.toast.warn) | `screens.jsx` | `recognized` / 마이크 오류 시 인라인 삽입 |

---

## 유지할 색상·타이포·간격 기준

### 색상 (CSS 변수로 선언)

```css
--attack:   #d9534f;   /* 공격 버튼, 명중 메시지, 패배 표시 */
--defense:  #428bca;   /* 방어 버튼, 막힘 메시지, 방코드 강조 테두리 */
--hp:       #3fb950;   /* HP 바 (70% 이상), 승리 표시, 다시 하기 버튼 */
--hp-low:   #d9534f;   /* HP 바 (30% 이하) */
--warn:     #e3a008;   /* 토스트 경고, 연결 불안정 인디케이터 */
--screen:   #11161e;   /* 화면 배경 */
--panel:    #19202b;   /* 카드 배경 */
--line:     #2a3442;   /* 테두리 */
--ink:      #f2f5f9;   /* 주요 텍스트 */
--ink-3:    #7e8a9a;   /* 보조 텍스트, 레이블 */
--ink-4:    #586474;   /* 힌트 텍스트 */
```

### 타이포그래피

| 용도 | 폰트 | 크기 | 굵기 |
|------|------|------|------|
| 서비스 타이틀 | Pretendard | 26px | 900 |
| 판정 메시지 (명중/막힘) | Pretendard | 30px | 800 |
| 승패 결과 | Pretendard | 52px | 900 |
| HP 수치 | 모노스페이스 | 26px | 800 |
| 방코드 | 모노스페이스 | 44px | 800 |
| 버튼 레이블 | Pretendard | 16–17px | 700 |
| 그룹 레이블 | Pretendard | 11px | 700, 대문자 |
| 보조 텍스트 | Pretendard | 12–13px | 600 |
| 모노스페이스 스택 | `ui-monospace, "SF Mono", "JetBrains Mono", Menlo, monospace` | — | — |

### 간격 기준

| 항목 | 값 |
|------|-----|
| 화면 패딩 | 20px (전투: 18px) |
| 버튼 높이 (주요) | 56px |
| 버튼 높이 (보조) | 48px |
| 동작 버튼 gap | 10px |
| 음성 버튼 크기 | 66×66px 원형 |
| HP 바 높이 | 14px |
| 카드 border-radius | 12px |
| 버튼 border-radius | 12px |

---

## 우선 반영할 디자인 요소 3개

### 1순위 — 로비 버튼 시각 위계
**이유:** QA에서 "수정 필요"였던 핵심 항목. 현재 스타일 없음.

```css
/* 추가할 CSS */
#create-btn {
  width: 100%; height: 56px;
  background: var(--attack); color: #fff;
  font-size: 18px; font-weight: 700;
  border: none; border-radius: 12px; cursor: pointer;
}
#join-btn {
  width: 100%; height: 48px;
  background: var(--panel); color: var(--ink);
  border: 1px solid var(--line);
  font-size: 16px; font-weight: 700;
  border-radius: 12px; cursor: pointer;
}
#code-input {
  width: 100%; height: 56px;
  background: var(--screen-2); border: 1px solid var(--line);
  border-radius: 12px; color: var(--ink);
  font-family: var(--mono); font-size: 26px;
  font-weight: 700; letter-spacing: 12px;
  text-align: center; text-indent: 12px;
}
```

### 2순위 — 결과 화면 독립 상태
**이유:** QA에서 "수정 필요"였던 핵심 항목. 지금은 텍스트만 있고 재시도 방법 없음.

```html
<!-- 추가할 HTML 구조 -->
<div id="result-ui" hidden>
  <div class="banner"><div class="lbl">요약</div><div class="res" id="result-verdict"></div></div>
  <div style="display:flex;gap:12px;margin-bottom:16px">
    <div class="card" style="flex:1;padding:14px 16px">
      <div class="result-player-label">나</div>
      <div class="result-hp" id="result-my-hp"></div>
    </div>
    <div class="card" style="flex:1;padding:14px 16px">
      <div class="result-player-label">상대</div>
      <div class="result-hp" id="result-opp-hp"></div>
    </div>
  </div>
  <div style="margin-top:auto">
    <button class="btn btn-win btn-lg btn-block" id="rematch-btn">같은 상대와 다시 하기</button>
    <button class="btn btn-ghost btn-md btn-block" id="lobby-btn" style="margin-top:10px">로비로 나가기</button>
  </div>
</div>
```

### 3순위 — 동작 버튼 CSS 정비
**이유:** 기존 `.act`에 레이블(상단/중단/하단) 구조와 공격/방어 색상이 없음.

```css
/* 교체할 CSS */
.act {
  height: 56px; border-radius: 12px;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 2px;
  font-weight: 700; cursor: pointer; color: #fff; border: none;
}
.act .lane { font-size: 11px; font-weight: 600; opacity: .8; }
.act .kind { font-size: 15px; }
.act.attack { background: var(--attack); }
.act.defend { background: var(--defense); }
.act[disabled] { opacity: .38; pointer-events: none; }
@media (max-width: 480px) { .act { padding: 0 4px; } }
```

---

## 버릴 요소

| 요소 | 이유 |
|------|------|
| `design-canvas.jsx` 전체 | Figma-ish 캔버스 뷰어 — 실제 앱에 불필요 |
| `screens.jsx` React 컴포넌트 구조 | 프로젝트는 바닐라 JS 방식 |
| `StatusBar` 컴포넌트 | 모바일 OS 상태바는 OS가 렌더링 |
| `DemoBadge` 컴포넌트 | 실제 데이터로 교체되면 불필요 |
| `design-output.html` / `design-extracted/` | 압축 해제 임시 파일 |
| React·Babel CDN 태그 | 바닐라 전환 시 제거 |

---

## Claude Design에 다시 요청할 요소

현재 8개 화면이 DESIGN_QA 기준을 모두 통과했으므로 **추가 요청 없음**.

향후 추가 요청이 필요해질 경우:
- 전투 화면 — 쿨다운 표시 방식 (버튼 위에 남은 시간 표시)
- 전투 화면 — 음성 인식 중 🎤 버튼 활성 상태 (누르는 동안 파동 애니메이션)
- 결과 화면 패배 버전 (현재 승리만 있음)

---

## 프로젝트 기존 CSS와 충돌할 수 있는 요소

| 항목 | 기존 `style.css` | 신규 디자인 | 충돌 위험 |
|------|----------------|-----------|---------|
| `.act` padding | `16px` (기본) / `20px 8px` (480px) | `height: 56px` + flex | **중간** — padding 제거하고 height 고정으로 교체 필요 |
| `.act.attack` / `.act.defend` | 기존: `.act.attack`, `.act.defend` | 동일 클래스명, 같은 색상 | **낮음** — 색상 일치, 구조만 변경 |
| `body` max-width | `max-width: 600px; margin: 0 auto` | 390px 화면 기준 | **낮음** — PC에서 중앙 정렬 유지되어 문제 없음 |
| `#result-msg` | `font-size: 1.4rem; font-weight: bold` | `.banner .res` 52px | **높음** — `#result-msg`를 결과 UI로 대체할 때 기존 참조 제거 필요 |
| `#controls` grid | `grid-template-columns: repeat(3, 1fr); gap: 8px` | 동일 + 공격/방어 2행 | **낮음** — gap을 8px→10px으로 조정 필요 |
| CSS 변수 | 없음 | `:root` 변수 다수 추가 | **없음** — 새로 추가이므로 충돌 없음 |
| Pretendard 폰트 | 없음 (`sans-serif`만) | CDN 링크 추가 | **없음** — 추가만 하면 됨 |

---

## 실제 구현 전 확인할 데이터·API 상태

| 항목 | 확인 방법 | 확인 이유 |
|------|----------|---------|
| `winner` 필드 형식 | `src/server/gameSession.js` 의 StateSnapshot 확인 | 결과 화면이 `snap.winner === myId` 비교로 승패 판단 |
| `lastResult.outcome` 값 목록 | `src/shared/combat.js` `resolveAttack` 반환값 확인 | 판정 메시지 매핑 (`hit`/`blocked`/`rejected`/`defending`) |
| 방코드 형식 | `src/server/roomManager.js` 코드 생성 로직 확인 | 4자리 대문자인지 — 모노스페이스 `letter-spacing: 12px` 레이아웃에 영향 |
| WebSocket 재연결 이벤트 | `public/client.js` `ws.onclose` / `ws.onerror` 확인 | 재연결 오버레이 표시 타이밍 결정 |
| 음성 인식 결과 메시지 형식 | WebSocket 프로토콜 `recognized` 페이로드 확인 | `msg.intent` null 여부로 토스트 표시 분기 |
| `npm test` PASS 여부 | `npm test` 실행 | 통합 전 기준선 확인 |

---

## Claude Code에게 전달할 최종 요청문

```
design-preview.html의 디자인을 public/style.css와 public/client.js에 반영해줘.
수정 범위는 DESIGN_HANDOFF.md의 "반영할 화면"과 "우선 반영할 디자인 요소 3개"로 한정한다.

작업 순서:
1. public/style.css에 CSS 변수(:root)와 버튼·HP바·판정·결과 스타일 추가
   - 기존 .act, #result-msg와 충돌하는 선언은 교체 (HANDOFF "충돌 항목" 참고)
   - Pretendard 폰트 CDN 링크를 public/index.html <head>에 추가

2. public/index.html에 결과 화면 HTML 구조(#result-ui) 추가
   - #game-ui 아래에 hidden 상태로 삽입

3. public/client.js에서:
   - winner 수신 시 #game-ui 숨기고 #result-ui 표시
   - opponentLeft 수신 시 오버레이 표시 + "로비로 돌아가기" 버튼 동작
   - ws.onclose / ws.onerror 시 재연결 오버레이 표시
   - recognized 실패(intent null) 시 .toast.warn 인라인 표시

제약:
- design-preview.html과 design-extracted/ 폴더는 수정·삭제하지 않는다
- React/Babel 코드를 public/에 도입하지 않는다
- 서버 코드(src/)는 수정하지 않는다
- 작업 전 npm test가 전체 PASS인지 먼저 확인한다
```
