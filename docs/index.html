<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>chat_db · 미니 채팅 DB</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">#</span>
      <span class="brand-name">chat_db</span>
      <span class="brand-sub">미니 채팅 DB</span>
    </div>
    <nav class="tabs" role="tablist">
      <button class="tab active" data-tab="chat" role="tab">채팅</button>
      <button class="tab" data-tab="console" role="tab">SQL 콘솔</button>
      <button class="tab" data-tab="lab" role="tab">최적화 실험</button>
      <button class="tab" data-tab="about" role="tab">설명</button>
    </nav>
    <label class="whoami">
      <span>현재 사용자</span>
      <select id="current-user" aria-label="현재 사용자"></select>
    </label>
  </header>

  <div id="loading" class="loading">DB 엔진(SQLite) 불러오는 중…</div>

  <!-- ===================== 채팅 ===================== -->
  <main id="tab-chat" class="tab-panel active">
    <div class="chat-layout">
      <aside class="sidebar">
        <section>
          <h2>채널 <small>(v_channel_stats 뷰)</small></h2>
          <ul id="channel-list" class="list"></ul>
          <form id="form-channel" class="inline-form">
            <input id="input-channel" maxlength="50" placeholder="새 채널 이름" autocomplete="off">
            <button type="submit">만들기</button>
          </form>
        </section>
        <section>
          <h2>사용자 <small>(users)</small></h2>
          <ul id="user-list" class="list"></ul>
          <form id="form-user" class="inline-form">
            <input id="input-user" maxlength="50" placeholder="새 사용자 이름" autocomplete="off">
            <button type="submit">추가</button>
          </form>
        </section>
      </aside>

      <section class="chat-main">
        <div class="chat-header" id="chat-header"></div>
        <div class="messages" id="messages"></div>
        <form id="form-message" class="composer">
          <div class="composer-note" id="composer-note"></div>
          <div class="composer-row">
            <textarea id="input-message" rows="1" maxlength="2000"
                      placeholder="메시지 보내기 (Enter 전송, Shift+Enter 줄바꿈)"></textarea>
            <button type="submit" id="btn-send">전송</button>
          </div>
          <div class="composer-meta"><span id="char-count">0</span> / 2000</div>
        </form>
      </section>

      <aside class="members">
        <h2>채널 멤버 <small>(channel_member)</small></h2>
        <div id="member-actions"></div>
        <ul id="member-list" class="list"></ul>
        <div id="member-add"></div>
      </aside>
    </div>

    <details class="sql-log" open>
      <summary>실행된 SQL <small>(방금 화면에서 한 동작이 실제로 실행한 쿼리)</small></summary>
      <ol id="sql-log"></ol>
    </details>
  </main>

  <!-- ===================== SQL 콘솔 ===================== -->
  <main id="tab-console" class="tab-panel">
    <div class="console">
      <div class="presets" id="presets"></div>
      <textarea id="console-input" spellcheck="false" rows="8"
                placeholder="SQL을 입력하고 Ctrl+Enter (또는 실행 버튼)"></textarea>
      <div class="console-actions">
        <button id="btn-run">실행 (Ctrl+Enter)</button>
        <span class="hint">채팅 화면과 같은 DB예요. 수정하면 채팅에도 바로 반영돼요.</span>
      </div>
      <div id="console-output"></div>
    </div>
  </main>

  <!-- ===================== 최적화 실험 ===================== -->
  <main id="tab-lab" class="tab-panel">
    <div class="lab">
      <p class="lab-intro">
        채팅 데이터와 <b>분리된 실험용 DB</b>를 메모리에 새로 만들어 실험해요.
        숫자는 지금 이 브라우저에서 <b>실제로 측정한 값</b>이에요.
      </p>
      <div class="lab-controls">
        <label>더미 메시지 수
          <select id="lab-n">
            <option value="10000">1만</option>
            <option value="100000" selected>10만</option>
            <option value="300000">30만</option>
          </select>
        </label>
        <label>INSERT 속도 비교 건수
          <select id="lab-m">
            <option value="1000">1천</option>
            <option value="10000" selected>1만</option>
          </select>
        </label>
        <button id="btn-lab">실험 전체 실행</button>
        <button id="btn-lab-copy" disabled>결과 복사 (보고서용)</button>
      </div>
      <div id="lab-status" class="lab-status"></div>
      <div id="lab-output"></div>
    </div>
  </main>

  <!-- ===================== 설명 ===================== -->
  <main id="tab-about" class="tab-panel">
    <article class="about" id="about"></article>
  </main>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  <script src="vendor/sql-wasm.js"></script>
  <script src="schema.js"></script>
  <script src="app.js"></script>
  <script src="lab.js"></script>
</body>
</html>
