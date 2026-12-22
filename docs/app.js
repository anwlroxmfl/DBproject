'use strict';

// =====================================================================
//  chat_db 웹 데모: 브라우저 안 SQLite(sql.js)로 동작하는 미니 채팅
//  데이터는 이 브라우저의 localStorage에만 저장됨
// =====================================================================

const STORAGE_KEY = 'chat_db.sqlite.v1';
const PREF_KEY = 'chat_db.prefs.v1';
const PAGE = 50;                 // "채널 최근 메시지 50개"
const REPO_URL = 'https://github.com/anwlroxmfl/DBproject';

let SQL = null;
let db = null;
const state = {
  userId: null, channelId: null, limit: PAGE, tab: 'chat',
  searchQ: '', searchScope: 'all', focusMsgId: null
};

// lab.js가 sql.js 엔진을 함께 쓰도록 공유
let resolveSqlReady;
window.sqlReady = new Promise((r) => { resolveSqlReady = r; });

// ---------------------------------------------------------------------
//  작은 도우미들
// ---------------------------------------------------------------------
const $ = (sel) => document.querySelector(sel);

// 사용자 입력은 항상 textContent로 넣어 HTML로 해석되지 않게 함(XSS 방지)
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

let toastTimer = null;
function toast(msg, kind = 'info') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 4200);
}

function bytesToB64(bytes) {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(s);
}
function b64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// SQLite 오류를 MySQL 오류 번호와 연결해서 설명
function explainError(e) {
  const m = String((e && e.message) || e);
  if (/UNIQUE constraint failed/i.test(m)) return `${m}\n→ 중복 키: MySQL의 1062와 같은 상황`;
  if (/FOREIGN KEY constraint failed/i.test(m)) return `${m}\n→ FK 위반: MySQL의 1452(없는 부모 참조) / 1451(자식이 있는 부모 삭제)과 같은 상황`;
  if (/CHECK constraint failed/i.test(m)) return `${m}\n→ CHECK 제약 위반: 빈 값이거나 길이 제한을 넘었어요`;
  if (/NOT NULL constraint failed/i.test(m)) return `${m}\n→ NOT NULL 위반: MySQL의 1048과 같은 상황`;
  if (/no such table/i.test(m)) return `${m}\n→ 없는 테이블: MySQL의 1146과 같은 상황`;
  if (/no such column/i.test(m)) return `${m}\n→ 없는 컬럼: MySQL의 1054와 같은 상황`;
  if (/syntax error/i.test(m)) return `${m}\n→ 문법 오류: MySQL의 1064와 같은 상황`;
  return m;
}

// ---------------------------------------------------------------------
//  SQL 실행 + 로그 ("실행된 SQL" 패널)
// ---------------------------------------------------------------------
const sqlLog = [];
const LOG_MAX = 80;

function logGroup(label) {
  sqlLog.push({ group: label, time: new Date() });
  trimLog();
}
function logSql(sql, params, ms, error, isRead) {
  sqlLog.push({ sql: sql.trim(), params, ms, error, isRead });
  trimLog();
}
function trimLog() {
  while (sqlLog.length > LOG_MAX) sqlLog.shift();
  renderLog();
}

function renderLog() {
  const ol = $('#sql-log');
  if (!ol) return;
  ol.replaceChildren();
  // 동작 묶음은 최신 것이 위로, 묶음 안의 쿼리는 실행 순서대로
  const groups = [];
  for (const e of sqlLog) {
    if (e.group || !groups.length) groups.push({ head: e.group ? e : null, items: [] });
    if (!e.group) groups[groups.length - 1].items.push(e);
  }
  for (const g of groups.reverse()) {
    if (g.head) {
      ol.append(el('li', { class: 'log-group' },
        `▶ ${g.head.group}`, el('span', { class: 'log-time' }, g.head.time.toLocaleTimeString())));
    }
    for (const e of g.items) {
      const params = e.params && e.params.length ? `  -- 값: ${JSON.stringify(e.params)}` : '';
      ol.append(el('li', { class: `log-sql${e.isRead ? ' read' : ''}${e.error ? ' error' : ''}` },
        el('code', {}, e.sql + params),
        el('span', { class: 'log-ms' }, e.error ? '오류' : `${e.ms.toFixed(2)} ms`)));
    }
  }
}

// SELECT: 행 객체 배열을 돌려줌
function q(sql, params = []) {
  const t = performance.now();
  const rows = [];
  let stmt = null;
  try {
    stmt = db.prepare(sql);
    stmt.bind(params);
    while (stmt.step()) rows.push(stmt.getAsObject());
  } catch (e) {
    logSql(sql, params, 0, e, true);
    throw e;
  } finally {
    if (stmt) stmt.free();
  }
  logSql(sql, params, performance.now() - t, null, true);
  return rows;
}

// INSERT / UPDATE / DELETE / BEGIN / COMMIT …
function run(sql, params = []) {
  const t = performance.now();
  try {
    db.run(sql, params);
  } catch (e) {
    logSql(sql, params, 0, e, false);
    throw e;
  }
  logSql(sql, params, performance.now() - t, null, false);
  return db.getRowsModified();
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, bytesToB64(db.export()));
  } catch (e) {
    toast('브라우저 저장 공간이 부족해서 저장하지 못했어요.', 'error');
  }
  db.run('PRAGMA foreign_keys = ON'); // export 후에도 FK 검사가 켜져 있도록
}

function savePrefs() {
  localStorage.setItem(PREF_KEY, JSON.stringify({ userId: state.userId, channelId: state.channelId }));
}
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    state.userId = p.userId ?? null;
    state.channelId = p.channelId ?? null;
  } catch { /* 무시 */ }
}

// 사용자가 한 동작 하나를 감싸서: 로그 그룹 → 실행 → 저장 → 다시 그리기
function action(label, fn) {
  logGroup(label);
  try {
    const result = fn();
    save();
    renderAll();
    return result;
  } catch (e) {
    renderAll();
    toast(explainError(e), 'error');
    return undefined;
  }
}

// ---------------------------------------------------------------------
//  동작들 (MySQL 버전의 SQL과 1:1로 대응)
// ---------------------------------------------------------------------
function createUser(name) {
  action(`사용자 추가: ${name}`, () => {
    run('INSERT INTO users (name) VALUES (?)', [name]);
    const id = q('SELECT last_insert_rowid() AS id')[0].id;
    if (state.userId === null) state.userId = id;
    savePrefs();
    toast(`사용자 "${name}" 추가 (user_id=${id})`);
  });
}

// 채널을 만들면 만든 사람이 자동으로 멤버가 됨: 두 INSERT를 한 트랜잭션으로 묶음
function createChannel(name) {
  action(`채널 만들기: ${name}`, () => {
    run('BEGIN TRANSACTION');
    try {
      run('INSERT INTO channels (channel_name) VALUES (?)', [name]);
      const id = q('SELECT last_insert_rowid() AS id')[0].id;
      if (state.userId !== null) {
        run('INSERT INTO channel_member (user_id, channel_id) VALUES (?, ?)', [state.userId, id]);
      }
      run('COMMIT');
      state.channelId = id;
      state.limit = PAGE;
      savePrefs();
      toast(`#${name} 채널을 만들었어요${state.userId !== null ? ' (만든 사람은 자동 가입)' : ''}`);
    } catch (e) {
      try { run('ROLLBACK'); } catch { /* 이미 취소됨 */ }
      throw e;
    }
  });
}

function joinChannel(userId, channelId) {
  action('채널 참가', () => {
    run('INSERT INTO channel_member (user_id, channel_id) VALUES (?, ?)', [userId, channelId]);
  });
}

function leaveChannel(userId, channelId) {
  action('채널에서 빼기', () => {
    run('DELETE FROM channel_member WHERE user_id = ? AND channel_id = ?', [userId, channelId]);
  });
}

function deleteUser(user) {
  const cnt = q('SELECT COUNT(*) AS c FROM messages WHERE user_id = ?', [user.user_id])[0].c;
  if (!confirm(`"${user.name}" 사용자를 탈퇴시킬까요?\n\n` +
               `· 가입 정보(channel_member)는 함께 삭제돼요 (ON DELETE CASCADE)\n` +
               `· 보낸 메시지 ${cnt}개는 남고 작성자만 NULL이 돼요 (ON DELETE SET NULL)`)) return;
  action(`사용자 탈퇴: ${user.name}`, () => {
    run('DELETE FROM users WHERE user_id = ?', [user.user_id]);
    if (state.userId === user.user_id) state.userId = null;
    savePrefs();
    toast(`"${user.name}" 탈퇴 완료: 메시지 ${cnt}개는 "(탈퇴한 사용자)"로 남았어요`);
  });
}

function deleteChannel(ch) {
  if (!confirm(`#${ch.channel_name} 채널을 삭제할까요?\n\n` +
               `· 메시지 ${ch.msg_count}개와 멤버 정보가 함께 삭제돼요 (ON DELETE CASCADE)`)) return;
  action(`채널 삭제: ${ch.channel_name}`, () => {
    run('DELETE FROM channels WHERE channel_id = ?', [ch.channel_id]);
    if (state.channelId === ch.channel_id) state.channelId = null;
    savePrefs();
  });
}

// send_message 프로시저와 같은 흐름: 트랜잭션 + 멤버가 아니면 거부
function sendMessage(userId, channelId, content) {
  return action('메시지 보내기 (send_message 프로시저와 같은 흐름)', () => {
    run('BEGIN TRANSACTION');
    try {
      const isMember = q(
        'SELECT COUNT(*) AS v_is_member FROM channel_member WHERE user_id = ? AND channel_id = ?',
        [userId, channelId])[0].v_is_member;
      if (isMember === 0) {
        run('ROLLBACK');
        toast('거부: 채널 멤버가 아님 (트랜잭션 ROLLBACK)', 'error');
        return false;
      }
      run('INSERT INTO messages (channel_id, user_id, content) VALUES (?, ?, ?)', [channelId, userId, content]);
      q('SELECT last_insert_rowid() AS msg_id');
      run('COMMIT');
      return true;
    } catch (e) {
      try { run('ROLLBACK'); } catch { /* 이미 취소됨 */ }
      throw e;
    }
  });
}

// ---------------------------------------------------------------------
//  화면 그리기
// ---------------------------------------------------------------------
let cache = { users: [], channels: [] };

function renderAll() {
  cache.users = q(`SELECT u.user_id, u.name, u.join_date, COUNT(cm.channel_id) AS ch_count
FROM users u
LEFT JOIN channel_member cm ON u.user_id = cm.user_id
GROUP BY u.user_id, u.name, u.join_date
ORDER BY u.user_id`);
  cache.channels = q('SELECT * FROM v_channel_stats ORDER BY channel_id');

  if (state.userId !== null && !cache.users.some((u) => u.user_id === state.userId)) state.userId = null;
  if (state.userId === null && cache.users.length) state.userId = cache.users[0].user_id;
  if (state.channelId !== null && !cache.channels.some((c) => c.channel_id === state.channelId)) state.channelId = null;
  if (state.channelId === null && cache.channels.length) state.channelId = cache.channels[0].channel_id;
  savePrefs();

  renderUserSelect();
  renderUsers();
  renderChannels();
  renderChat();
  renderSearch();
}

function avatar(userId, name) {
  const hue = userId === null ? 0 : (userId * 67) % 360;
  const style = userId === null ? 'background:#4e5058' : `background:hsl(${hue} 55% 45%)`;
  return el('div', { class: 'avatar', style, 'aria-hidden': 'true' }, userId === null ? '?' : (name || '?').trim().charAt(0));
}

function renderUserSelect() {
  const sel = $('#current-user');
  sel.replaceChildren();
  if (!cache.users.length) {
    sel.append(el('option', { value: '' }, '(사용자 없음)'));
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  for (const u of cache.users) {
    sel.append(el('option', { value: u.user_id, selected: u.user_id === state.userId }, `${u.name} (#${u.user_id})`));
  }
}

function renderUsers() {
  const ul = $('#user-list');
  ul.replaceChildren();
  if (!cache.users.length) {
    ul.append(el('li', { class: 'empty' }, '아직 사용자가 없어요'));
    return;
  }
  for (const u of cache.users) {
    ul.append(el('li', { class: `row${u.user_id === state.userId ? ' current' : ''}` },
      avatar(u.user_id, u.name),
      el('button', {
        class: 'row-main', title: '이 사용자로 바꾸기',
        onclick: () => { state.userId = u.user_id; savePrefs(); renderAll(); }
      },
        el('span', { class: 'row-name' }, u.name),
        el('span', { class: 'row-sub' }, `가입 ${u.join_date} · 채널 ${u.ch_count}`)),
      el('button', { class: 'icon-btn', title: '탈퇴', 'aria-label': `${u.name} 탈퇴`, onclick: () => deleteUser(u) }, '×')));
  }
}

function renderChannels() {
  const ul = $('#channel-list');
  ul.replaceChildren();
  if (!cache.channels.length) {
    ul.append(el('li', { class: 'empty' }, '아직 채널이 없어요'));
    return;
  }
  for (const c of cache.channels) {
    ul.append(el('li', { class: `row${c.channel_id === state.channelId ? ' current' : ''}` },
      el('button', {
        class: 'row-main channel',
        onclick: () => { state.channelId = c.channel_id; state.limit = PAGE; savePrefs(); renderAll(); }
      },
        el('span', { class: 'row-name' }, `# ${c.channel_name}`),
        el('span', { class: 'badge', title: '메시지 수' }, c.msg_count)),
      el('button', { class: 'icon-btn', title: '채널 삭제', 'aria-label': `${c.channel_name} 삭제`, onclick: () => deleteChannel(c) }, '×')));
  }
}

function onboarding() {
  const hasUser = cache.users.length > 0;
  const hasChannel = cache.channels.length > 0;
  const step = (done, text) => el('li', { class: done ? 'done' : '' }, done ? '✔ ' : '', text);
  return el('div', { class: 'onboarding' },
    el('h3', {}, 'chat_db에 오신 걸 환영해요'),
    el('p', {}, '빈 DB에서 시작해요. 아래 순서대로 직접 데이터를 만들어 보세요.'),
    el('ol', {},
      step(hasUser, '왼쪽 "사용자"에서 사용자를 추가해요 → users INSERT'),
      step(hasChannel, '왼쪽 "채널"에서 채널을 만들어요 → channels + channel_member INSERT (트랜잭션)'),
      step(false, '메시지를 보내요 → 멤버인지 확인 후 messages INSERT (멤버가 아니면 거부)')),
    el('p', { class: 'muted' }, '화면 아래 "실행된 SQL"에서 각 동작이 실제로 실행한 쿼리를 볼 수 있어요.'));
}

function renderChat() {
  const header = $('#chat-header');
  const box = $('#messages');
  const note = $('#composer-note');
  const input = $('#input-message');
  const sendBtn = $('#btn-send');
  header.replaceChildren();
  box.replaceChildren();
  note.replaceChildren();

  const ch = cache.channels.find((c) => c.channel_id === state.channelId);
  const me = cache.users.find((u) => u.user_id === state.userId);

  if (!ch || !me) {
    header.append(el('span', { class: 'chat-title' }, ch ? `# ${ch.channel_name}` : '채널 없음'));
    box.append(onboarding());
    input.disabled = true;
    sendBtn.disabled = true;
    note.append(!me ? '먼저 사용자를 추가하세요.' : '먼저 채널을 만드세요.');
    renderMembers(ch, me);
    return;
  }

  input.disabled = false;
  sendBtn.disabled = false;

  // 채널 최근 메시지 50개 (복합 인덱스 idx_channel_created 사용) + 보낸 사람 이름 JOIN
  const rows = q(`SELECT m.msg_id, m.user_id, IFNULL(u.name, '(탈퇴한 사용자)') AS sender,
       m.content, m.created_at
FROM messages m
LEFT JOIN users u ON m.user_id = u.user_id
WHERE m.channel_id = ?
ORDER BY m.created_at DESC, m.msg_id DESC
LIMIT ?`, [ch.channel_id, state.limit]).reverse();

  const memberCount = q('SELECT COUNT(*) AS c FROM channel_member WHERE channel_id = ?', [ch.channel_id])[0].c;
  const isMember = q('SELECT COUNT(*) AS c FROM channel_member WHERE user_id = ? AND channel_id = ?',
    [me.user_id, ch.channel_id])[0].c > 0;

  header.append(
    el('span', { class: 'chat-title' }, `# ${ch.channel_name}`),
    el('span', { class: 'chat-sub' }, `멤버 ${memberCount}명 · 메시지 ${ch.msg_count}개`));

  if (ch.msg_count > rows.length) {
    box.append(el('button', {
      class: 'load-more',
      onclick: () => { state.limit += PAGE; renderAll(); }
    }, `이전 메시지 ${Math.min(PAGE, ch.msg_count - rows.length)}개 더 보기 (${rows.length}/${ch.msg_count})`));
  }

  if (!rows.length) {
    box.append(el('div', { class: 'empty-chat' }, `#${ch.channel_name} 채널의 첫 메시지를 보내 보세요.`));
  }

  let lastDate = '';
  for (const m of rows) {
    const date = m.created_at.slice(0, 10);
    if (date !== lastDate) {
      box.append(el('div', { class: 'date-divider' }, el('span', {}, date)));
      lastDate = date;
    }
    box.append(el('div', { class: `msg${m.msg_id === state.focusMsgId ? ' focus' : ''}`, 'data-msg-id': m.msg_id },
      avatar(m.user_id, m.sender),
      el('div', { class: 'msg-body' },
        el('div', { class: 'msg-head' },
          el('span', { class: `msg-sender${m.user_id === null ? ' deleted' : ''}` }, m.sender),
          el('span', { class: 'msg-time', title: `msg_id=${m.msg_id} · ${m.created_at}` }, m.created_at.slice(11, 16))),
        el('div', { class: 'msg-content' }, highlight(m.content, state.searchQ)))));
  }
  const focused = state.focusMsgId !== null && box.querySelector(`[data-msg-id="${state.focusMsgId}"]`);
  if (focused) {
    focused.scrollIntoView({ block: 'center' });
    state.focusMsgId = null;
  } else {
    box.scrollTop = box.scrollHeight;
  }

  if (!isMember) {
    note.append(el('span', { class: 'warn' },
      `⚠ ${me.name}님은 #${ch.channel_name} 멤버가 아니에요. 보내면 프로시저처럼 거부돼요. 오른쪽에서 "채널 참가"를 누르세요.`));
  } else {
    note.append(el('span', { class: 'muted' }, `${me.name}(으)로 보내는 중`));
  }

  renderMembers(ch, me, isMember);
}

function renderMembers(ch, me, isMember) {
  const actions = $('#member-actions');
  const ul = $('#member-list');
  const add = $('#member-add');
  actions.replaceChildren();
  ul.replaceChildren();
  add.replaceChildren();
  if (!ch) {
    ul.append(el('li', { class: 'empty' }, '채널을 선택하세요'));
    return;
  }

  if (me) {
    actions.append(isMember
      ? el('button', { class: 'secondary wide', onclick: () => leaveChannel(me.user_id, ch.channel_id) }, `${me.name} 채널 나가기`)
      : el('button', { class: 'primary wide', onclick: () => joinChannel(me.user_id, ch.channel_id) }, `${me.name} 채널 참가`));
  }

  const members = q(`SELECT u.user_id, u.name
FROM channel_member cm
JOIN users u ON cm.user_id = u.user_id
WHERE cm.channel_id = ?
ORDER BY u.name`, [ch.channel_id]);

  if (!members.length) ul.append(el('li', { class: 'empty' }, '멤버가 없어요'));
  for (const u of members) {
    ul.append(el('li', { class: `row${me && u.user_id === me.user_id ? ' current' : ''}` },
      avatar(u.user_id, u.name),
      el('span', { class: 'row-main static' }, el('span', { class: 'row-name' }, u.name)),
      el('button', { class: 'icon-btn', title: '채널에서 빼기', 'aria-label': `${u.name} 빼기`, onclick: () => leaveChannel(u.user_id, ch.channel_id) }, '×')));
  }

  // 아직 멤버가 아닌 사용자 (서브쿼리)
  const others = q(`SELECT user_id, name FROM users
WHERE user_id NOT IN (SELECT user_id FROM channel_member WHERE channel_id = ?)
ORDER BY name`, [ch.channel_id]);
  if (others.length) {
    const sel = el('select', { 'aria-label': '추가할 사용자' },
      others.map((u) => el('option', { value: u.user_id }, u.name)));
    add.append(el('div', { class: 'inline-form' }, sel,
      el('button', { onclick: () => joinChannel(Number(sel.value), ch.channel_id) }, '멤버 추가')));
  }
}

// ---------------------------------------------------------------------
//  메시지 검색 (LIKE)
// ---------------------------------------------------------------------
const SEARCH_LIMIT = 50;

// LIKE에서 %와 _는 특수 문자라서, 사용자가 입력한 %·_를 글자 그대로 찾도록 \로 감쌈
function escapeLike(s) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// 검색어 부분을 <mark>로 감싼 노드 목록 (textContent만 사용하므로 안전)
function highlight(text, kw) {
  if (!kw) return text;
  const re = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const out = [];
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(el('mark', {}, m[0]));
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function searchWhere() {
  const where = ["m.content LIKE ? ESCAPE '\\'"];
  const params = [`%${escapeLike(state.searchQ)}%`];
  if (state.searchScope === 'channel' && state.channelId !== null) {
    where.push('m.channel_id = ?');
    params.push(state.channelId);
  }
  return { where: where.join(' AND '), params };
}

function renderSearch() {
  const panel = $('#search-results');
  panel.replaceChildren();
  if (!state.searchQ) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  const { where, params } = searchWhere();
  let rows = [];
  let total = 0;
  try {
    total = q(`SELECT COUNT(*) AS cnt FROM messages m WHERE ${where}`, params)[0].cnt;
    rows = q(`SELECT m.msg_id, m.channel_id, c.channel_name, m.user_id,
       IFNULL(u.name, '(탈퇴한 사용자)') AS sender, m.content, m.created_at
FROM messages m
JOIN channels c   ON m.channel_id = c.channel_id
LEFT JOIN users u ON m.user_id = u.user_id
WHERE ${where}
ORDER BY m.created_at DESC, m.msg_id DESC
LIMIT ${SEARCH_LIMIT}`, params);
  } catch (e) {
    panel.append(el('div', { class: 'err' }, explainError(e)));
    return;
  }

  const scopeText = state.searchScope === 'channel'
    ? `#${(cache.channels.find((c) => c.channel_id === state.channelId) || {}).channel_name || ''} 채널`
    : '전체 채널';
  panel.append(el('div', { class: 'search-head' },
    el('span', {}, `"${state.searchQ}" 검색 결과 ${total}건 · ${scopeText}`,
      total > SEARCH_LIMIT ? ` (최신 ${SEARCH_LIMIT}건 표시)` : ''),
    el('button', { class: 'icon-btn always', title: '검색 닫기', 'aria-label': '검색 닫기', onclick: clearSearch }, '×')));

  if (!rows.length) {
    panel.append(el('div', { class: 'empty' }, '일치하는 메시지가 없어요.'));
    return;
  }
  const ul = el('ul', { class: 'search-list' });
  for (const m of rows) {
    ul.append(el('li', {},
      el('button', { class: 'search-item', onclick: () => jumpTo(m) },
        el('div', { class: 'search-meta' },
          el('span', { class: 'search-channel' }, `# ${m.channel_name}`),
          el('span', { class: `msg-sender${m.user_id === null ? ' deleted' : ''}` }, m.sender),
          el('span', { class: 'msg-time' }, m.created_at.slice(0, 16))),
        el('div', { class: 'search-text' }, highlight(m.content, state.searchQ)))));
  }
  panel.append(ul);
}

// 결과를 누르면 그 채널로 이동하고, 메시지가 화면에 들어오도록 불러올 개수를 늘림
function jumpTo(m) {
  logGroup(`검색 결과로 이동: msg_id=${m.msg_id}`);
  const newer = q(`SELECT COUNT(*) AS cnt FROM messages
WHERE channel_id = ?
  AND (created_at > ? OR (created_at = ? AND msg_id >= ?))`,
  [m.channel_id, m.created_at, m.created_at, m.msg_id])[0].cnt;
  state.channelId = m.channel_id;
  state.limit = Math.max(PAGE, Math.ceil(newer / PAGE) * PAGE);
  state.focusMsgId = m.msg_id;
  savePrefs();
  renderAll();
}

function clearSearch() {
  state.searchQ = '';
  $('#input-search').value = '';
  renderAll();
}

// ---------------------------------------------------------------------
//  SQL 콘솔
// ---------------------------------------------------------------------
function renderPresets() {
  const box = $('#presets');
  box.replaceChildren();
  for (const p of CONSOLE_PRESETS) {
    box.append(el('button', {
      class: 'chip',
      onclick: () => { $('#console-input').value = p.sql; runConsole(); }
    }, p.label));
  }
}

function resultTable(res) {
  const MAX = 500;
  const table = el('table', { class: 'result' },
    el('thead', {}, el('tr', {}, res.columns.map((c) => el('th', {}, c)))),
    el('tbody', {}, res.values.slice(0, MAX).map((row) =>
      el('tr', {}, row.map((v) => el('td', { class: v === null ? 'null' : '' }, v === null ? 'NULL' : String(v)))))));
  const wrap = el('div', { class: 'result-wrap' }, table);
  const info = `${res.values.length}행${res.values.length > MAX ? ` (앞 ${MAX}행만 표시)` : ''}`;
  return el('div', {}, el('div', { class: 'result-info' }, info), wrap);
}

function runConsole() {
  const sql = $('#console-input').value.trim();
  const out = $('#console-output');
  out.replaceChildren();
  if (!sql) return;
  logGroup('SQL 콘솔에서 직접 실행');
  const before = db.exec('SELECT total_changes() AS n')[0].values[0][0];
  const t = performance.now();
  try {
    const results = db.exec(sql);
    const ms = performance.now() - t;
    logSql(sql, [], ms, null, false);
    const after = db.exec('SELECT total_changes() AS n')[0].values[0][0];
    const changed = after - before;
    out.append(el('div', { class: 'ok' },
      `실행 완료 · ${ms.toFixed(2)} ms${changed > 0 ? ` · 변경된 행 ${changed}개 (저장됨)` : ''}`));
    for (const r of results) out.append(resultTable(r));
    if (!results.length && changed === 0) out.append(el('div', { class: 'muted' }, '돌려준 행이 없어요.'));
    if (changed > 0) save();
  } catch (e) {
    logSql(sql, [], 0, e, false);
    out.append(el('pre', { class: 'err' }, explainError(e)));
  }
}

// ---------------------------------------------------------------------
//  설명 탭 (정적 내용)
// ---------------------------------------------------------------------
function renderAbout() {
  const a = $('#about');
  a.innerHTML = `
<h2>chat_db: 미니 채팅 DB 웹 데모</h2>
<p>학교 DB 최종 프로젝트 <b>chat_db</b>를 실제로 써 볼 수 있게 만든 페이지예요.
서버 없이 <b>브라우저 안에서 SQLite(sql.js)</b>가 돌아가고, 데이터는 <b>이 브라우저(localStorage)에만</b> 저장돼요.
그래서 다른 사람과 데이터가 공유되지는 않아요.</p>
<p>MySQL용 원본 스크립트: <a href="${REPO_URL}/blob/main/chat_db.sql" target="_blank" rel="noopener">chat_db.sql</a>
· 보고서: <a href="${REPO_URL}/blob/main/%EB%B3%B4%EA%B3%A0%EC%84%9C.md" target="_blank" rel="noopener">보고서.md</a></p>

<h3>테이블 구조</h3>
<pre class="erd">users ──&lt; channel_member &gt;── channels
  │                             │
  └────────&lt;  messages  &gt;───────┘</pre>
<table class="result">
<thead><tr><th>테이블</th><th>컬럼</th><th>키</th><th>설명</th></tr></thead>
<tbody>
<tr><td>users</td><td>user_id, name, join_date</td><td>PK user_id</td><td>사용자</td></tr>
<tr><td>channels</td><td>channel_id, channel_name</td><td>PK channel_id</td><td>채널</td></tr>
<tr><td>channel_member</td><td>user_id, channel_id</td><td>PK (user_id, channel_id), FK 2개 (CASCADE)</td><td>가입 명부 (다대다 연결)</td></tr>
<tr><td>messages</td><td>msg_id, channel_id, user_id, content, created_at</td><td>PK msg_id, FK channel_id (CASCADE), FK user_id (SET NULL)</td><td>메시지</td></tr>
</tbody></table>
<p>뷰 <code>v_channel_stats</code>(채널별 메시지 수)는 왼쪽 채널 목록을 그릴 때 쓰고,
메시지 보내기는 <code>send_message</code> 프로시저와 같은 흐름(트랜잭션 → 멤버 확인 → INSERT/거부)으로 동작해요.</p>

<h3>MySQL 버전과의 차이</h3>
<table class="result">
<thead><tr><th>항목</th><th>MySQL (chat_db.sql)</th><th>이 페이지 (SQLite)</th></tr></thead>
<tbody>
<tr><td>자동 번호</td><td>AUTO_INCREMENT</td><td>INTEGER PRIMARY KEY AUTOINCREMENT</td></tr>
<tr><td>자료형</td><td>VARCHAR(50), VARCHAR(2000), DATETIME</td><td>TEXT + CHECK(length …)로 길이 제한</td></tr>
<tr><td>저장 프로시저</td><td>CREATE PROCEDURE send_message</td><td>SQLite에는 프로시저가 없어서 같은 SQL 흐름을 JavaScript에서 실행</td></tr>
<tr><td>FK 검사</td><td>항상 켜짐</td><td>PRAGMA foreign_keys = ON으로 켜야 함</td></tr>
<tr><td>FK 컬럼 인덱스</td><td>InnoDB가 자동 생성</td><td>자동 생성 안 함 → 직접 만듦</td></tr>
<tr><td>실행 계획</td><td>EXPLAIN / EXPLAIN ANALYZE</td><td>EXPLAIN QUERY PLAN</td></tr>
<tr><td>사용자·권한</td><td>CREATE USER, GRANT</td><td>없음 (파일 하나짜리 DB라서 해당 없음)</td></tr>
</tbody></table>

<h3>실행 계획 읽는 법 (MySQL ↔ SQLite)</h3>
<table class="result">
<thead><tr><th>의미</th><th>MySQL EXPLAIN</th><th>SQLite EXPLAIN QUERY PLAN</th></tr></thead>
<tbody>
<tr><td>테이블 전체를 읽음</td><td>type = ALL</td><td>SCAN messages</td></tr>
<tr><td>인덱스로 찾아감</td><td>type = ref</td><td>SEARCH messages USING INDEX …</td></tr>
<tr><td>읽은 뒤 따로 정렬</td><td>Extra: Using filesort</td><td>USE TEMP B-TREE FOR ORDER BY</td></tr>
<tr><td>인덱스 순서를 거꾸로 읽어 정렬 생략</td><td>Extra: Backward index scan</td><td>(TEMP B-TREE 줄이 사라짐)</td></tr>
</tbody></table>

<h3>데이터 관리</h3>
<p>
  <button id="btn-download" class="secondary">DB 파일 내려받기 (.sqlite)</button>
  <button id="btn-reset" class="danger">DB 초기화 (전부 삭제)</button>
</p>
<p class="muted">내려받은 파일은 DB Browser for SQLite 같은 프로그램으로 열 수 있어요.
sql.js(MIT 라이선스)를 사용했어요.</p>
`;
  $('#btn-download').addEventListener('click', downloadDb);
  $('#btn-reset').addEventListener('click', resetDb);
}

function downloadDb() {
  const blob = new Blob([db.export()], { type: 'application/vnd.sqlite3' });
  db.run('PRAGMA foreign_keys = ON');
  const a = el('a', { href: URL.createObjectURL(blob), download: 'chat_db.sqlite' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function resetDb() {
  if (!confirm('이 브라우저에 저장된 사용자·채널·메시지를 전부 지우고 빈 DB로 다시 시작할까요?')) return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(PREF_KEY);
  db.close();
  db = new SQL.Database();
  db.exec(APP_SCHEMA_SQL);
  state.userId = null;
  state.channelId = null;
  state.limit = PAGE;
  sqlLog.length = 0;
  logGroup('DB 초기화');
  save();
  renderAll();
  toast('빈 DB로 초기화했어요.');
}

// ---------------------------------------------------------------------
//  이벤트 연결
// ---------------------------------------------------------------------
function switchTab(name) {
  state.tab = name;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
  if (name === 'chat') renderAll();
}

function bindEvents() {
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  $('#current-user').addEventListener('change', (e) => {
    state.userId = Number(e.target.value);
    savePrefs();
    renderAll();
  });

  $('#form-user').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#input-user').value.trim();
    if (!v) return;
    createUser(v);
    $('#input-user').value = '';
  });

  $('#form-channel').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#input-channel').value.trim();
    if (!v) return;
    createChannel(v);
    $('#input-channel').value = '';
  });

  const input = $('#input-message');
  const submitMessage = () => {
    const v = input.value;
    if (!v.trim() || state.userId === null || state.channelId === null) return;
    if (sendMessage(state.userId, state.channelId, v)) {
      input.value = '';
      autoGrow();
    }
  };
  const autoGrow = () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
    $('#char-count').textContent = input.value.length;
  };
  input.addEventListener('input', autoGrow);
  input.addEventListener('keydown', (e) => {
    // 한글 입력 중(조합 중) Enter는 무시해야 글자가 두 번 전송되지 않음
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      submitMessage();
    }
  });
  $('#form-message').addEventListener('submit', (e) => { e.preventDefault(); submitMessage(); });

  let searchTimer = null;
  const doSearch = () => {
    const v = $('#input-search').value.trim();
    if (v === state.searchQ) return;
    state.searchQ = v;
    if (v) logGroup(`메시지 검색: "${v}"`);
    renderSearch();
    renderChat();
  };
  $('#input-search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(doSearch, 300);
  });
  $('#input-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { clearTimeout(searchTimer); doSearch(); }
    if (e.key === 'Escape') clearSearch();
  });
  $('#search-scope').addEventListener('change', (e) => {
    state.searchScope = e.target.value;
    if (state.searchQ) logGroup(`메시지 검색 범위 변경: ${e.target.value === 'all' ? '전체 채널' : '이 채널'}`);
    renderSearch();
  });

  $('#btn-run').addEventListener('click', runConsole);
  $('#console-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runConsole(); }
  });
}

// ---------------------------------------------------------------------
//  시작
// ---------------------------------------------------------------------
initSqlJs({ locateFile: (f) => `vendor/${f}` }).then((S) => {
  SQL = S;
  resolveSqlReady(S);
  const saved = localStorage.getItem(STORAGE_KEY);
  try {
    db = saved ? new SQL.Database(b64ToBytes(saved)) : new SQL.Database();
    db.exec(APP_SCHEMA_SQL);
  } catch (e) {
    // 저장본이 깨졌으면 빈 DB로 시작
    db = new SQL.Database();
    db.exec(APP_SCHEMA_SQL);
    toast('저장된 데이터를 읽지 못해서 빈 DB로 시작했어요.', 'error');
  }
  loadPrefs();
  bindEvents();
  renderPresets();
  renderAbout();
  logGroup(saved ? '저장된 DB 불러오기' : '빈 DB 만들기 (CREATE TABLE · VIEW · INDEX)');
  save();
  renderAll();
  $('#loading').remove();
}).catch((e) => {
  $('#loading').textContent = `DB 엔진을 불러오지 못했어요: ${e.message || e}`;
});
