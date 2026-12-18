:root {
  --bg-0: #1b1c20;
  --bg-1: #232429;
  --bg-2: #2c2e34;
  --bg-3: #383a42;
  --line: #3d3f47;
  --text: #e3e5e8;
  --muted: #9a9ca3;
  --accent: #6b78ff;
  --accent-2: #8a94ff;
  --ok: #3ba55d;
  --warn: #e8b94a;
  --danger: #e5534b;
  --radius: 8px;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
}

* { box-sizing: border-box; }
html, body { height: 100%; }
body {
  margin: 0;
  background: var(--bg-0);
  color: var(--text);
  font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Segoe UI", sans-serif;
  display: flex;
  flex-direction: column;
}
button, input, select, textarea { font: inherit; color: inherit; }
a { color: var(--accent-2); }
code, pre { font-family: var(--mono); font-size: 13px; }
small { color: var(--muted); font-weight: 400; }
.muted { color: var(--muted); }

/* ---------- 상단 바 ---------- */
.topbar {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 10px 18px;
  background: var(--bg-1);
  border-bottom: 1px solid var(--line);
  flex-wrap: wrap;
}
.brand { display: flex; align-items: baseline; gap: 8px; }
.brand-mark {
  display: inline-grid; place-items: center;
  width: 28px; height: 28px; border-radius: 8px;
  background: var(--accent); color: #fff; font-weight: 800;
  align-self: center;
}
.brand-name { font-weight: 700; font-size: 17px; }
.brand-sub { color: var(--muted); font-size: 13px; }
.tabs { display: flex; gap: 4px; }
.tab {
  background: none; border: 0; padding: 6px 12px; border-radius: 6px;
  color: var(--muted); cursor: pointer;
}
.tab:hover { background: var(--bg-2); color: var(--text); }
.tab.active { background: var(--bg-3); color: var(--text); }
.whoami { margin-left: auto; display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); }
.whoami select { min-width: 160px; }

select, input, textarea {
  background: var(--bg-0);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 8px;
}
select:focus, input:focus, textarea:focus, button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
button {
  background: var(--accent); color: #fff; border: 0; border-radius: 6px;
  padding: 6px 12px; cursor: pointer; white-space: nowrap;
}
button:hover { background: var(--accent-2); }
button:disabled { opacity: .45; cursor: not-allowed; }
button.secondary { background: var(--bg-3); color: var(--text); }
button.secondary:hover { background: #454852; }
button.danger { background: var(--danger); }
button.wide { width: 100%; margin-bottom: 10px; }

.loading { padding: 40px; text-align: center; color: var(--muted); }

/* ---------- 탭 패널 ---------- */
.tab-panel { display: none; flex: 1; min-height: 0; }
.tab-panel.active { display: flex; flex-direction: column; }

/* ---------- 채팅 ---------- */
.chat-layout {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: 260px 1fr 240px;
}
.sidebar, .members {
  background: var(--bg-1);
  overflow-y: auto;
  padding: 14px 12px;
}
.sidebar { border-right: 1px solid var(--line); }
.members { border-left: 1px solid var(--line); }
.sidebar section + section { margin-top: 22px; }
h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin: 0 0 8px; }

.list { list-style: none; margin: 0 0 8px; padding: 0; }
.list .empty { color: var(--muted); font-size: 13px; padding: 4px 6px; }
.row {
  display: flex; align-items: center; gap: 8px;
  padding: 3px 4px; border-radius: 6px;
}
.row:hover { background: var(--bg-2); }
.row.current { background: var(--bg-3); }
.row-main {
  flex: 1; min-width: 0;
  display: flex; flex-direction: column; align-items: flex-start;
  background: none; border: 0; padding: 2px 0; text-align: left; color: var(--text);
}
.row-main:hover { background: none; }
.row-main.channel { flex-direction: row; align-items: center; justify-content: space-between; gap: 8px; }
.row-main.static { cursor: default; }
.row-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.row-sub { font-size: 12px; color: var(--muted); }
.badge {
  background: var(--bg-0); color: var(--muted);
  font-size: 12px; padding: 0 7px; border-radius: 10px;
}
.icon-btn {
  background: none; color: var(--muted); padding: 0 6px; font-size: 18px; line-height: 1;
  visibility: hidden;
}
.row:hover .icon-btn, .icon-btn:focus-visible { visibility: visible; }
.icon-btn:hover { background: none; color: var(--danger); }

.inline-form { display: flex; gap: 6px; }
.inline-form input, .inline-form select { flex: 1; min-width: 0; }

.avatar {
  flex: none;
  width: 32px; height: 32px; border-radius: 50%;
  display: grid; place-items: center;
  color: #fff; font-weight: 700; font-size: 14px;
}

.chat-main { display: flex; flex-direction: column; min-height: 0; background: var(--bg-2); }
.chat-header {
  display: flex; align-items: baseline; gap: 12px;
  padding: 12px 18px; border-bottom: 1px solid var(--line);
}
.chat-title { font-weight: 700; font-size: 16px; }
.chat-sub { color: var(--muted); font-size: 13px; }
.messages { flex: 1; overflow-y: auto; padding: 12px 18px; }
.msg { display: flex; gap: 12px; padding: 6px 0; }
.msg-body { min-width: 0; }
.msg-head { display: flex; align-items: baseline; gap: 8px; }
.msg-sender { font-weight: 600; }
.msg-sender.deleted { color: var(--muted); font-style: italic; font-weight: 400; }
.msg-time { color: var(--muted); font-size: 12px; }
.msg-content { white-space: pre-wrap; overflow-wrap: anywhere; }
.date-divider { display: flex; align-items: center; gap: 10px; margin: 14px 0 6px; color: var(--muted); font-size: 12px; }
.date-divider::before, .date-divider::after { content: ""; flex: 1; border-top: 1px solid var(--line); }
.load-more { display: block; margin: 4px auto 10px; background: var(--bg-3); color: var(--text); font-size: 13px; }
.empty-chat { color: var(--muted); text-align: center; margin-top: 40px; }

.onboarding { max-width: 520px; margin: 40px auto; background: var(--bg-1); border: 1px solid var(--line); border-radius: var(--radius); padding: 20px 24px; }
.onboarding h3 { margin: 0 0 6px; }
.onboarding ol { padding-left: 20px; }
.onboarding li { margin: 6px 0; }
.onboarding li.done { color: var(--ok); }

.composer { padding: 10px 18px 12px; border-top: 1px solid var(--line); }
.composer-note { font-size: 13px; min-height: 20px; margin-bottom: 6px; }
.composer-note .warn { color: var(--warn); }
.composer-row { display: flex; gap: 8px; align-items: flex-end; }
.composer textarea { flex: 1; resize: none; min-height: 40px; max-height: 180px; padding: 9px 12px; background: var(--bg-3); border-color: transparent; }
.composer button { height: 40px; }
.composer-meta { text-align: right; font-size: 12px; color: var(--muted); margin-top: 4px; }

/* ---------- 실행된 SQL ---------- */
.sql-log {
  background: var(--bg-1); border-top: 1px solid var(--line);
  max-height: 32vh; overflow-y: auto; padding: 6px 18px 10px;
}
.sql-log summary { cursor: pointer; padding: 4px 0; font-size: 13px; font-weight: 600; }
.sql-log ol { list-style: none; margin: 4px 0 0; padding: 0; }
.log-group { color: var(--accent-2); font-size: 13px; font-weight: 600; margin-top: 8px; display: flex; justify-content: space-between; }
.log-time { color: var(--muted); font-weight: 400; }
.log-sql { display: flex; justify-content: space-between; gap: 12px; padding: 3px 0 3px 14px; border-left: 2px solid var(--accent); margin: 2px 0; }
.log-sql.read { border-left-color: var(--line); }
.log-sql.read code { color: var(--muted); }
.log-sql.error { border-left-color: var(--danger); }
.log-sql code { white-space: pre-wrap; overflow-wrap: anywhere; }
.log-ms { color: var(--muted); font-size: 12px; white-space: nowrap; }

/* ---------- SQL 콘솔 ---------- */
.console, .lab, .about { width: 100%; max-width: 1100px; margin: 0 auto; padding: 18px; overflow-y: auto; }
.tab-panel#tab-console, .tab-panel#tab-lab, .tab-panel#tab-about { overflow-y: auto; }
.presets { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.chip { background: var(--bg-3); color: var(--text); border-radius: 14px; font-size: 13px; padding: 4px 12px; }
.chip:hover { background: #454852; }
#console-input { width: 100%; font-family: var(--mono); font-size: 13px; resize: vertical; }
.console-actions { display: flex; align-items: center; gap: 12px; margin: 8px 0 14px; }
.hint { color: var(--muted); font-size: 13px; }
.ok { color: var(--ok); font-size: 13px; margin-bottom: 8px; }
.err { color: #ffb4ae; background: #3a1f1f; border: 1px solid #5c2b2b; padding: 10px 12px; border-radius: 6px; white-space: pre-wrap; }

.result-wrap { overflow-x: auto; margin-bottom: 14px; }
.result-info { font-size: 12px; color: var(--muted); margin: 4px 0; }
table.result { border-collapse: collapse; width: 100%; font-size: 13px; }
table.result th, table.result td { border: 1px solid var(--line); padding: 6px 9px; text-align: left; vertical-align: top; }
table.result th { background: var(--bg-2); font-weight: 600; }
table.result td.null { color: var(--muted); font-style: italic; }
table.result td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }

/* ---------- 최적화 실험 ---------- */
.lab-intro { margin-top: 0; }
.lab-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 10px; }
.lab-controls label { display: flex; align-items: center; gap: 6px; font-size: 14px; }
.lab-status { min-height: 22px; color: var(--accent-2); font-size: 14px; margin-bottom: 8px; }
.lab-card { background: var(--bg-1); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px 18px; margin-bottom: 14px; }
.lab-card h3 { margin: 0 0 8px; font-size: 16px; }
pre.query { background: var(--bg-0); padding: 8px 12px; border-radius: 6px; overflow-x: auto; }

/* ---------- 설명 ---------- */
.about h2 { font-size: 20px; text-transform: none; letter-spacing: 0; color: var(--text); }
.about h3 { margin-top: 26px; }
.about pre.erd { background: var(--bg-1); padding: 12px 16px; border-radius: 6px; display: inline-block; }
.about button { margin-right: 8px; }

/* ---------- 알림 ---------- */
.toast {
  position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 20px);
  background: var(--bg-3); color: var(--text); border: 1px solid var(--line);
  padding: 10px 16px; border-radius: 8px; max-width: min(640px, 92vw);
  white-space: pre-wrap; opacity: 0; pointer-events: none; transition: .2s;
  box-shadow: 0 6px 24px rgba(0, 0, 0, .35); z-index: 10;
}
.toast.show { opacity: 1; transform: translate(-50%, 0); }
.toast.error { border-color: var(--danger); }

/* ---------- 좁은 화면 ---------- */
@media (max-width: 960px) {
  .chat-layout {
    grid-template-columns: 230px 1fr;
    grid-template-rows: 1fr auto;
    grid-template-areas: "side main" "mem main";
  }
  .sidebar { grid-area: side; }
  .chat-main { grid-area: main; }
  .members { grid-area: mem; border-left: 0; border-right: 1px solid var(--line); border-top: 1px solid var(--line); max-height: 40vh; }
}
@media (max-width: 680px) {
  .chat-layout {
    flex: none;
    grid-template-columns: 1fr;
    grid-template-rows: auto 70vh auto;
    grid-template-areas: "side" "main" "mem";
  }
  .tab-panel#tab-chat { overflow-y: auto; }
  .sql-log { max-height: none; overflow: visible; }
  .sidebar { border-right: 0; border-bottom: 1px solid var(--line); }
  .members { border-right: 0; max-height: none; }
  .whoami { margin-left: 0; }
  .icon-btn { visibility: visible; }
}
