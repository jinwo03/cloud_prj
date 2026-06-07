// screens.jsx — 음성 전투 게임 화면 초안 (모든 데이터는 데모용/샘플)
const { useState } = React;

/* ============ shared bits ============ */
function StatusBar({ time = "9:41" }) {
  return (
    <div className="sb">
      <span>{time}</span>
      <div className="dots">
        <span></span><span></span><span></span>
        <span style={{ marginLeft: 4 }}>5G</span>
        <span className="bat" style={{ marginLeft: 6 }}><i></i></span>
      </div>
    </div>
  );
}

function DemoBadge({ children = "데모용 샘플" }) {
  return <span className="demo">{children}</span>;
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="11" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="17" x2="12" y2="21" />
      <line x1="8" y1="21" x2="16" y2="21" />
    </svg>
  );
}

function PlayerPanel({ role, name, avatar, side, hp, max = 100 }) {
  const pct = Math.round((hp / max) * 100);
  const low = pct <= 30;
  return (
    <div className="pl">
      <div className={"ava " + side}>{avatar}</div>
      <div className="meta">
        <div className="nm">
          {name} <span className="role">· {role}</span>
        </div>
        <div className="hprow">
          <div className={"hpbar" + (low ? " low" : "")} style={{ flex: 1 }}>
            <i style={{ width: pct + "%" }}></i>
          </div>
          <span className="hpnum">{hp} / {max}</span>
        </div>
      </div>
    </div>
  );
}

const LANES = ["상단", "중단", "하단"];

function ActionGrid({ disabled = false }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div className="group-label" style={{ marginBottom: 8 }}>공격 — 상대 HP 감소</div>
        <div className="actions">
          {LANES.map((l) => (
            <button key={l} className="act atk" disabled={disabled}>
              <span className="lane">{l}</span><span className="kind">공격</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="group-label" style={{ marginBottom: 8 }}>방어 — 같은 라인 막기</div>
        <div className="actions">
          {LANES.map((l) => (
            <button key={l} className="act def" disabled={disabled}>
              <span className="lane">{l}</span><span className="kind">방어</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function MicZone({ state = "idle", disabled = false }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <div className={"mic" + (disabled ? " disabled" : "")}><MicIcon /></div>
      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-3)" }}>
        {disabled ? "마이크 사용 불가" : "누르고 말하기 · “상단 공격”"}
      </div>
    </div>
  );
}

/* shell: a 390px screen with status bar + scroll-free body */
function Screen({ children, pad = 20 }) {
  return (
    <div className="screen tall">
      <StatusBar />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: pad, minHeight: 0 }}>
        {children}
      </div>
    </div>
  );
}

/* ============ 1. 로비 (입력) ============ */
function Lobby() {
  return (
    <Screen>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: "-.5px", lineHeight: 1.05 }}>
            보이스<span style={{ color: "var(--attack)" }}>·</span>배틀
          </div>
          <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 6, fontWeight: 600 }}>
            음성·버튼으로 상·중·하단을 공격·방어해 상대 HP를 0으로 만드는 실시간 2인 대전
          </div>
        </div>
        <DemoBadge />
      </div>

      <div style={{ flex: 1 }} />

      {/* primary entry */}
      <button className="btn btn-primary btn-lg btn-block" style={{ fontSize: 18 }}>
        방 만들기
      </button>
      <div style={{ fontSize: 12, color: "var(--ink-4)", textAlign: "center", marginTop: 8, fontWeight: 600 }}>
        방을 만들면 4자리 코드가 발급돼요
      </div>

      <div className="divider" style={{ margin: "22px 0" }}>또는 코드로 참가</div>

      {/* guest entry */}
      <div className="field-label">방 코드 4자리</div>
      <input className="code-input" defaultValue="ABCD" maxLength={4} aria-label="방 코드" />
      <button className="btn btn-ghost btn-md btn-block" style={{ marginTop: 12 }}>
        참가
      </button>

      <div style={{ flex: 1 }} />
      <div style={{ fontSize: 11.5, color: "var(--ink-4)", textAlign: "center", fontWeight: 600 }}>
        예시 코드 · ABCD / 1234 형식
      </div>
    </Screen>
  );
}

/* ============ 2. 대기 (처리 중) ============ */
function Waiting() {
  return (
    <Screen>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="conn">방 생성됨 · 호스트</span>
        <DemoBadge />
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26 }}>
        <div className="spinner"></div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 19, fontWeight: 800 }}>상대를 기다리는 중…</div>
          <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 6, fontWeight: 600 }}>
            상대가 같은 코드로 참가하면 자동으로 시작돼요
          </div>
        </div>

        {/* room code highlighted */}
        <div style={{ width: "100%", maxWidth: 280 }}>
          <div className="field-label" style={{ textAlign: "center" }}>방 코드</div>
          <div style={{
            background: "var(--screen-2)", border: "1px solid var(--defense)",
            borderRadius: "var(--r-md)", padding: "18px 0", textAlign: "center",
            boxShadow: "0 0 0 4px rgba(66,139,202,.12)"
          }}>
            <span style={{ fontFamily: "var(--mono)", fontSize: 44, fontWeight: 800, letterSpacing: 14, textIndent: 14, color: "var(--ink)" }}>
              ABCD
            </span>
          </div>
          <div style={{ fontSize: 12, color: "var(--ink-4)", textAlign: "center", marginTop: 8, fontWeight: 600 }}>
            이 코드를 상대에게 알려주세요 (데모용)
          </div>
        </div>
      </div>

      <button className="btn btn-ghost btn-md btn-block">방 나가기</button>
    </Screen>
  );
}

/* ============ battle layout (shared by 전투 + 오류) ============ */
function BattleBody({ enemyHp = 80, myHp = 100, judge, micState = "idle", micDisabled = false, actionsDisabled = false, inlineToast }) {
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className={"conn" + (actionsDisabled ? " bad" : "")}>
          {actionsDisabled ? "연결 불안정" : "연결됨"}
        </span>
        <DemoBadge />
      </div>

      {/* enemy (top) */}
      <div style={{ marginTop: 12 }}>
        <PlayerPanel role="상대" name="Player B" avatar="B" side="enemy" hp={enemyHp} />
      </div>

      {/* center judgment */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 70 }}>
        <div className="judge">
          {judge ? (
            <>
              <div className={"big " + judge.type}>{judge.title}</div>
              <div className="sub">{judge.lane} {judge.kind} <span className="dmg">{judge.dmg}</span></div>
            </>
          ) : (
            <div className="sub" style={{ fontSize: 14 }}>동작을 선택하세요</div>
          )}
        </div>
        {inlineToast}
      </div>

      {/* me (bottom) */}
      <div style={{ marginBottom: 12 }}>
        <PlayerPanel role="나" name="Player A" avatar="A" side="me" hp={myHp} />
      </div>

      <ActionGrid disabled={actionsDisabled} />

      <div style={{ marginTop: 12, display: "flex", justifyContent: "center" }}>
        <MicZone state={micState} disabled={micDisabled} />
      </div>
    </>
  );
}

/* ============ 3. 전투 ============ */
function Battle() {
  return (
    <Screen pad={18}>
      <BattleBody
        enemyHp={60}
        myHp={100}
        judge={{ type: "hit", title: "명중!", lane: "상단", kind: "공격", dmg: "−20" }}
      />
    </Screen>
  );
}

/* ============ 4. 결과 ============ */
function Result() {
  const log = [
    { t: "hit", who: "내 상단 공격 → Player B", d: "−20" },
    { t: "block", who: "Player B 중단 방어 → 내 공격", d: "막힘" },
    { t: "hit", who: "내 하단 공격 → Player B", d: "−25" },
    { t: "block", who: "내 상단 방어 → B 공격", d: "막힘" },
    { t: "hit", who: "내 중단 공격 → Player B", d: "−15" },
  ];
  return (
    <Screen pad={18}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}><DemoBadge /></div>

      {/* 요약 */}
      <div className="banner" style={{ paddingTop: 16 }}>
        <div className="lbl">요약</div>
        <div className="res win">승리!</div>
      </div>
      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
        <div className="card" style={{ flex: 1, padding: "14px 16px" }}>
          <div style={{ fontSize: 12, color: "var(--ink-4)", fontWeight: 700 }}>나 · Player A</div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 26, fontWeight: 800, color: "var(--hp)", marginTop: 4 }}>45 <span style={{ fontSize: 13, color: "var(--ink-4)" }}>HP</span></div>
        </div>
        <div className="card" style={{ flex: 1, padding: "14px 16px" }}>
          <div style={{ fontSize: 12, color: "var(--ink-4)", fontWeight: 700 }}>상대 · Player B</div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 26, fontWeight: 800, color: "var(--lose)", marginTop: 4 }}>0 <span style={{ fontSize: 13, color: "var(--ink-4)" }}>HP</span></div>
        </div>
      </div>

      {/* 근거 */}
      <div className="card" style={{ overflow: "hidden", marginBottom: 16 }}>
        <div className="card-h" style={{ paddingBottom: 10 }}>근거 · 마지막 판정 로그</div>
        {log.map((r, i) => (
          <div className="logrow" key={i}>
            <span className={"tag " + r.t}>{r.t === "hit" ? "명중" : "막힘"}</span>
            <span className="who">{r.who}</span>
            <span className="d">{r.d}</span>
          </div>
        ))}
      </div>

      <div style={{ flex: 1 }} />

      {/* 다음 행동 */}
      <div className="group-label" style={{ marginBottom: 10 }}>다음 행동</div>
      <button className="btn btn-win btn-lg btn-block">같은 상대와 다시 하기</button>
      <button className="btn btn-ghost btn-md btn-block" style={{ marginTop: 10 }}>로비로 나가기</button>
    </Screen>
  );
}

/* ============ 5. 오류 — WebSocket 재연결 ============ */
function ErrReconnect() {
  return (
    <Screen pad={18}>
      <BattleBody enemyHp={60} myHp={100} actionsDisabled judge={{ type: "hit", title: "명중!", lane: "상단", kind: "공격", dmg: "−20" }} />
      <div className="overlay">
        <div className="spinner"></div>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>연결 중…</div>
          <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 6, fontWeight: 600 }}>
            네트워크가 복구되면 자동으로 이어집니다<br />동작 버튼은 잠시 비활성화돼요
          </div>
        </div>
      </div>
    </Screen>
  );
}

/* ============ 6. 오류 — 음성 인식 실패 (인라인, 게임 중단 없음) ============ */
function ErrVoice() {
  return (
    <Screen pad={18}>
      <BattleBody
        enemyHp={60}
        myHp={100}
        judge={null}
        inlineToast={
          <div className="toast warn" style={{ marginTop: 8 }}>
            <MicWarnIcon />
            <span>다시 말해주세요 — 인식하지 못했어요</span>
          </div>
        }
      />
    </Screen>
  );
}

function MicWarnIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="13" /><line x1="12" y1="16" x2="12" y2="16" />
    </svg>
  );
}

/* ============ 7. 오류 — 마이크 권한 거부 ============ */
function ErrMic() {
  return (
    <Screen pad={18}>
      <BattleBody
        enemyHp={60}
        myHp={100}
        judge={null}
        micDisabled
        inlineToast={
          <div className="toast warn" style={{ marginTop: 8, alignItems: "flex-start" }}>
            <MicWarnIcon />
            <span>마이크 권한 필요 — <strong style={{ color: "#fff" }}>버튼으로 계속 플레이</strong>할 수 있어요</span>
          </div>
        }
      />
    </Screen>
  );
}

/* ============ 8. 오류 — 상대 연결 끊김 ============ */
function ErrLeft() {
  return (
    <Screen pad={18}>
      <BattleBody enemyHp={60} myHp={100} actionsDisabled judge={{ type: "hit", title: "명중!", lane: "상단", kind: "공격", dmg: "−20" }} />
      <div className="overlay">
        <div style={{
          width: 56, height: 56, borderRadius: "50%", display: "grid", placeItems: "center",
          background: "rgba(217,83,79,.16)", border: "1px solid rgba(217,83,79,.4)", color: "#f08f8c"
        }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 17l5-5-5-5" /><path d="M21 12H9" /><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          </svg>
        </div>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>상대가 나갔습니다</div>
          <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 6, fontWeight: 600 }}>
            경기가 종료되었어요. 로비에서 다시 시작할 수 있어요.
          </div>
        </div>
        <button className="btn btn-ghost btn-md" style={{ minWidth: 200 }}>로비로 돌아가기</button>
      </div>
    </Screen>
  );
}

/* ============ canvas ============ */
function App() {
  const { DesignCanvas, DCSection, DCArtboard } = window;
  const H = 820;
  return (
    <DesignCanvas>
      <DCSection id="flow" title="핵심 흐름" subtitle="입력 → 처리 중 → 전투 → 결과 (모바일 390px · 데모용 샘플)">
        <DCArtboard id="lobby" label="1 · 로비 (입력)" width={390} height={H}><Lobby /></DCArtboard>
        <DCArtboard id="waiting" label="2 · 대기 (처리 중)" width={390} height={H}><Waiting /></DCArtboard>
        <DCArtboard id="battle" label="3 · 전투 (핵심)" width={390} height={H}><Battle /></DCArtboard>
        <DCArtboard id="result" label="4 · 결과 (요약·근거·다음 행동)" width={390} height={H}><Result /></DCArtboard>
      </DCSection>

      <DCSection id="states" title="오류 · 빈 상태" subtitle="로딩 / 인라인 메시지 / 권한 거부 / 연결 끊김">
        <DCArtboard id="reconnect" label="WebSocket 재연결 중" width={390} height={H}><ErrReconnect /></DCArtboard>
        <DCArtboard id="voicefail" label="음성 인식 실패 (인라인)" width={390} height={H}><ErrVoice /></DCArtboard>
        <DCArtboard id="micdenied" label="마이크 권한 거부" width={390} height={H}><ErrMic /></DCArtboard>
        <DCArtboard id="oppleft" label="상대 연결 끊김" width={390} height={H}><ErrLeft /></DCArtboard>
      </DCSection>
    </DesignCanvas>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
