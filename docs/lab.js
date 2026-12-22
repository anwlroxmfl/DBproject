'use strict';

// =====================================================================
//  최적화 실험 (채팅 데이터와 분리된 메모리 DB에서 실행)
//  6-1 더미 데이터 생성 · 6-2 인덱스 전후 실행 계획/시간 · 6-3 autocommit vs 트랜잭션
// =====================================================================

(function () {
  const $ = (sel) => document.querySelector(sel);
  const tick = () => new Promise((r) => setTimeout(r, 30));
  const TARGET_QUERY = 'SELECT * FROM messages WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50';
  const SEARCH_QUERY = "SELECT * FROM messages WHERE content LIKE '%#77777%' ORDER BY created_at DESC LIMIT 50";
  let lastMarkdown = '';

  function status(text) { $('#lab-status').textContent = text; }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fmtMs(ms) {
    if (ms >= 100) return `${ms.toFixed(0)} ms`;
    if (ms >= 1) return `${ms.toFixed(2)} ms`;
    return `${ms.toFixed(3)} ms`;
  }

  function browserName() {
    const ua = navigator.userAgent;
    let m;
    if ((m = ua.match(/Edg\/(\d+)/))) return `Edge ${m[1]}`;
    if ((m = ua.match(/Chrome\/(\d+)/))) return `Chrome ${m[1]}`;
    if ((m = ua.match(/Firefox\/(\d+)/))) return `Firefox ${m[1]}`;
    if ((m = ua.match(/Version\/(\d+).*Safari/))) return `Safari ${m[1]}`;
    return '브라우저';
  }

  // 실행 계획 텍스트
  function plan(db, sql = TARGET_QUERY) {
    const r = db.exec(`EXPLAIN QUERY PLAN ${sql}`);
    return r[0].values.map((row) => row[3]);
  }

  // 평균 실행 시간: 300ms가 찰 때까지 반복해서 평균 (타이머 해상도 문제를 줄이기 위해)
  function timeQuery(db, sql = TARGET_QUERY) {
    for (let i = 0; i < 3; i++) db.exec(sql); // 워밍업
    let reps = 0;
    const start = performance.now();
    let elapsed = 0;
    while (elapsed < 300 && reps < 5000) {
      db.exec(sql);
      reps++;
      elapsed = performance.now() - start;
    }
    return { avg: elapsed / reps, reps };
  }

  function interpret(lines) {
    const text = lines.join(' ');
    const out = [];
    if (/\bSCAN messages\b/.test(text)) out.push('전체 스캔 (MySQL type=ALL)');
    const idx = text.match(/USING (?:COVERING )?INDEX (\w+)/);
    if (idx) out.push(`인덱스 ${idx[1]}로 검색 (MySQL type=ref)`);
    if (/TEMP B-TREE FOR ORDER BY/.test(text)) out.push('읽은 뒤 따로 정렬 (MySQL Using filesort)');
    else out.push('정렬 없이 인덱스 순서대로 50개만 읽음');
    return out;
  }

  async function runLab() {
    const btn = $('#btn-lab');
    const copyBtn = $('#btn-lab-copy');
    const output = $('#lab-output');
    btn.disabled = true;
    copyBtn.disabled = true;
    output.replaceChildren();

    const N = Number($('#lab-n').value);
    const M = Number($('#lab-m').value);
    const SQL = await window.sqlReady;
    const db = new SQL.Database();

    try {
      // ---------- 준비: 테이블만 만들고 인덱스는 만들지 않음
      db.exec(TABLES_SQL);
      const sqliteVersion = db.exec('SELECT sqlite_version()')[0].values[0][0];
      db.exec('BEGIN');
      ['유저1', '유저2', '유저3', '유저4', '유저5', '유저6']
        .forEach((n) => db.run('INSERT INTO users (name) VALUES (?)', [n]));
      ['채널1', '채널2', '채널3', '채널4', '채널5']
        .forEach((n) => db.run('INSERT INTO channels (channel_name) VALUES (?)', [n]));
      // chat_db.sql과 같은 가입 관계 13쌍
      const pairs = [[1, 1], [1, 2], [1, 4], [2, 1], [2, 3], [2, 4], [3, 1], [3, 3], [4, 1], [4, 4], [4, 5], [5, 1], [5, 5]];
      pairs.forEach(([u, c]) => db.run('INSERT INTO channel_member (user_id, channel_id) VALUES (?, ?)', [u, c]));
      db.exec('COMMIT');

      // ---------- 6-1. 더미 메시지 N건 (WHILE 반복 = JS 반복문, 한 트랜잭션)
      status(`1/4 · 더미 메시지 ${N.toLocaleString()}건 생성 중…`);
      await tick();
      let t = performance.now();
      db.exec('BEGIN');
      const ins = db.prepare(`INSERT INTO messages (channel_id, user_id, content, created_at)
        VALUES (?, ?, ?, strftime('%Y-%m-%d %H:%M:%f', 'now', 'localtime', ?))`);
      for (let i = 0; i < N; i++) {
        const [u, c] = pairs[Math.floor(Math.random() * pairs.length)];
        const offset = `-${Math.floor(Math.random() * 90 * 24 * 3600)} seconds`;
        ins.run([c, u, `더미 메시지 #${i}`, offset]);
      }
      ins.free();
      db.exec('COMMIT');
      const genMs = performance.now() - t;
      const ch1 = db.exec('SELECT COUNT(*) FROM messages WHERE channel_id = 1')[0].values[0][0];

      // ---------- 6-2. 실행 계획 + 시간: A(인덱스 없음) → B(channel_id) → C(복합)
      status('2/4 · A: 인덱스 없이 측정 중…');
      await tick();
      db.exec('ANALYZE');
      const A = { plan: plan(db), ...timeQuery(db) };

      status('3/4 · B: channel_id 인덱스 / C: (channel_id, created_at) 복합 인덱스 측정 중…');
      await tick();
      db.exec('CREATE INDEX idx_messages_channel ON messages (channel_id); ANALYZE;');
      const B = { plan: plan(db), ...timeQuery(db) };

      // MySQL에서는 복합 인덱스가 FK 인덱스를 자동으로 대신했으므로, 여기서도 B 인덱스를 지우고 C를 만듦
      db.exec('DROP INDEX idx_messages_channel; CREATE INDEX idx_channel_created ON messages (channel_id, created_at); ANALYZE;');
      const C = { plan: plan(db), ...timeQuery(db) };

      // 6-2 보충. 메시지 검색 LIKE '%단어%': 앞에 %가 붙으면 B-tree 인덱스로 찾아갈 수 없음
      const S = { plan: plan(db, SEARCH_QUERY), ...timeQuery(db, SEARCH_QUERY) };
      const sHits = db.exec("SELECT COUNT(*) FROM messages WHERE content LIKE '%#77777%'")[0].values[0][0];

      // ---------- 6-3. INSERT M건: autocommit vs 한 번에 COMMIT
      status(`4/4 · INSERT ${M.toLocaleString()}건 속도 비교 중…`);
      await tick();
      const speed = db.prepare("INSERT INTO messages (channel_id, user_id, content) VALUES (1, 1, ?)");
      t = performance.now();
      for (let i = 0; i < M; i++) speed.run([`속도 테스트 #${i}`]);       // 문장마다 자동 COMMIT
      const autoMs = performance.now() - t;
      t = performance.now();
      db.exec('BEGIN');
      for (let i = 0; i < M; i++) speed.run([`속도 테스트 #${i}`]);
      db.exec('COMMIT');
      const txMs = performance.now() - t;
      speed.free();

      // ---------- 결과 그리기
      const env = `${browserName()} · sql.js 1.17.0 · SQLite ${sqliteVersion}`;
      const cases = [
        ['A. 인덱스 없음', A],
        ['B. channel_id 인덱스', B],
        ['C. (channel_id, created_at) 복합 인덱스', C]
      ];
      const best = C.avg;
      output.innerHTML = `
<section class="lab-card">
  <h3>6-1. 더미 메시지 생성</h3>
  <p><b>${N.toLocaleString()}건</b>을 트랜잭션 하나로 넣는 데 <b>${fmtMs(genMs)}</b> 걸렸어요.
  (채널 1에 ${ch1.toLocaleString()}건)</p>
</section>
<section class="lab-card">
  <h3>6-2. "채널 최근 메시지 50개" 실행 계획과 시간</h3>
  <pre class="query">${esc(TARGET_QUERY)};</pre>
  <div class="result-wrap"><table class="result">
    <thead><tr><th>단계</th><th>EXPLAIN QUERY PLAN</th><th>해석</th><th>평균 실행 시간</th><th>C 대비</th></tr></thead>
    <tbody>
    ${cases.map(([label, r]) => `<tr>
      <td>${esc(label)}</td>
      <td><code>${r.plan.map(esc).join('<br>')}</code></td>
      <td>${interpret(r.plan).map(esc).join('<br>')}</td>
      <td class="num">${fmtMs(r.avg)}<br><small>${r.reps.toLocaleString()}회 평균</small></td>
      <td class="num">${(r.avg / best).toFixed(0)}배</td>
    </tr>`).join('')}
    </tbody>
  </table></div>
  <p>복합 인덱스(C)는 인덱스 없음(A)보다 <b>약 ${(A.avg / C.avg).toFixed(0)}배</b> 빨랐어요.
  ${B.avg > A.avg
      ? 'B(단일 인덱스)가 A보다 오히려 느렸어요. 인덱스로 찾은 행마다 테이블을 다시 읽고 정렬까지 해야 해서, 순서대로 전부 읽는 것보다 손해일 수 있어요.'
      : 'B(단일 인덱스)는 A보다 빨랐지만 여전히 정렬(TEMP B-TREE)이 필요해요.'}</p>
</section>
<section class="lab-card">
  <h3>메시지 검색: LIKE '%단어%'</h3>
  <pre class="query">${esc(SEARCH_QUERY)};</pre>
  <div class="result-wrap"><table class="result">
    <thead><tr><th>EXPLAIN QUERY PLAN</th><th>해석</th><th>평균 실행 시간</th></tr></thead>
    <tbody><tr>
      <td><code>${S.plan.map(esc).join('<br>')}</code></td>
      <td>${/\bSCAN\b/.test(S.plan.join(' '))
        ? '인덱스로 찾아가지 못하고 전체를 훑음 (MySQL type=ALL)' : esc(interpret(S.plan).join(' · '))}</td>
      <td class="num">${fmtMs(S.avg)}<br><small>찾은 메시지 ${sHits}건</small></td>
    </tr></tbody>
  </table></div>
  <p>검색어 앞에 <code>%</code>가 붙으면 "어디서 시작하는지" 모르기 때문에 정렬된 인덱스로 찾아갈 수 없어요.
  채널 최근 메시지(C, ${fmtMs(C.avg)})보다 <b>약 ${(S.avg / C.avg).toFixed(0)}배</b> 느려요.
  그래서 실제 대형 서비스는 메시지 검색용으로 DB와 별도의 <b>검색 전용 인덱스(검색 엔진)</b>를 따로 둬요.</p>
</section>
<section class="lab-card">
  <h3>6-3. INSERT ${M.toLocaleString()}건: autocommit vs 한 번에 COMMIT</h3>
  <div class="result-wrap"><table class="result">
    <thead><tr><th>방식</th><th>시간</th></tr></thead>
    <tbody>
      <tr><td>autocommit (문장마다 COMMIT)</td><td class="num">${fmtMs(autoMs)}</td></tr>
      <tr><td>BEGIN … 한 번에 COMMIT</td><td class="num">${fmtMs(txMs)}</td></tr>
    </tbody>
  </table></div>
  <p>트랜잭션으로 묶으니 <b>약 ${(autoMs / txMs).toFixed(1)}배</b> 빨랐어요.
  이 실험 DB는 메모리에 있어 디스크 기록(fsync)이 없는데도, COMMIT마다 트랜잭션을 열고 닫는 비용이 쌓여요.
  디스크에 쓰는 MySQL에서는 차이가 더 커져요.</p>
</section>
<p class="muted">측정 환경: ${esc(env)}</p>`;

      lastMarkdown = [
        `### 웹 데모 실측 (${env})`,
        '',
        `- 더미 메시지 ${N.toLocaleString()}건 생성(트랜잭션 1개): ${fmtMs(genMs)}`,
        '',
        '| 단계 | EXPLAIN QUERY PLAN | 평균 실행 시간 |',
        '|---|---|---|',
        ...cases.map(([label, r]) => `| ${label} | ${r.plan.join(' / ')} | ${fmtMs(r.avg)} |`),
        '',
        `- 복합 인덱스(C)는 인덱스 없음(A)보다 약 ${(A.avg / C.avg).toFixed(0)}배 빠름`,
        '',
        '| 메시지 검색 | EXPLAIN QUERY PLAN | 평균 실행 시간 |',
        '|---|---|---|',
        `| LIKE '%#77777%' | ${S.plan.join(' / ')} | ${fmtMs(S.avg)} |`,
        '',
        `| INSERT ${M.toLocaleString()}건 | 시간 |`,
        '|---|---|',
        `| autocommit | ${fmtMs(autoMs)} |`,
        `| 한 번에 COMMIT | ${fmtMs(txMs)} |`,
        '',
        `- 트랜잭션으로 묶으면 약 ${(autoMs / txMs).toFixed(1)}배 빠름`
      ].join('\n');
      window.labResult = { N, M, genMs, A, B, C, S, sHits, autoMs, txMs, env, markdown: lastMarkdown };
      status('완료 ✔');
      copyBtn.disabled = false;
    } catch (e) {
      status(`실험 중 오류: ${e.message || e}`);
    } finally {
      db.close();
      btn.disabled = false;
    }
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(lastMarkdown);
      status('결과를 클립보드에 복사했어요. 보고서에 붙여 넣으세요.');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = lastMarkdown;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      status('결과를 복사했어요.');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#btn-lab').addEventListener('click', runLab);
    $('#btn-lab-copy').addEventListener('click', copyResult);
  });
  if (document.readyState !== 'loading') {
    $('#btn-lab').addEventListener('click', runLab);
    $('#btn-lab-copy').addEventListener('click', copyResult);
  }
})();
