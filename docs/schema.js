// chat_db 스키마 (SQLite 버전)
// MySQL용 chat_db.sql과 같은 구조를 브라우저 안 SQLite(sql.js)로 옮긴 것.
// 차이점은 설명 탭에 정리되어 있음.

const TABLES_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    user_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT    NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 50),
    join_date TEXT    NOT NULL DEFAULT (date('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS channels (
    channel_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_name TEXT    NOT NULL CHECK (length(trim(channel_name)) BETWEEN 1 AND 50)
);

CREATE TABLE IF NOT EXISTS channel_member (
    user_id    INTEGER NOT NULL,
    channel_id INTEGER NOT NULL,
    PRIMARY KEY (user_id, channel_id),
    FOREIGN KEY (user_id)    REFERENCES users(user_id)       ON DELETE CASCADE,
    FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
    msg_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id INTEGER NOT NULL,
    user_id    INTEGER NULL,
    content    TEXT    NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
    created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now', 'localtime')),
    FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(user_id)       ON DELETE SET NULL
);
`;

const VIEW_SQL = `
CREATE VIEW IF NOT EXISTS v_channel_stats AS
SELECT c.channel_id,
       c.channel_name,
       COUNT(m.msg_id)   AS msg_count,
       MAX(m.created_at) AS last_msg_at
FROM channels c
LEFT JOIN messages m ON c.channel_id = m.channel_id
GROUP BY c.channel_id, c.channel_name;
`;

// 채팅 앱용 인덱스: 6-2 실험에서 효과를 확인한 복합 인덱스 + 탈퇴 처리(SET NULL)용 user_id 인덱스
const APP_INDEX_SQL = `
CREATE INDEX IF NOT EXISTS idx_channel_created ON messages (channel_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_user   ON messages (user_id);
`;

const APP_SCHEMA_SQL = TABLES_SQL + VIEW_SQL + APP_INDEX_SQL;

// SQL 콘솔 예시 버튼
const CONSOLE_PRESETS = [
  {
    label: '채널 대화 (3개 테이블 JOIN)',
    sql: `SELECT c.channel_name AS 채널,
       IFNULL(u.name, '(탈퇴한 사용자)') AS 보낸사람,
       m.content AS 내용,
       m.created_at AS 시간
FROM messages m
JOIN channels c   ON m.channel_id = c.channel_id
LEFT JOIN users u ON m.user_id = u.user_id
ORDER BY m.created_at DESC
LIMIT 20;`
  },
  {
    label: '유저별 가입 채널 수',
    sql: `SELECT u.name AS 이름, COUNT(cm.channel_id) AS 가입채널수
FROM users u
LEFT JOIN channel_member cm ON u.user_id = cm.user_id
GROUP BY u.user_id, u.name
ORDER BY 가입채널수 DESC;`
  },
  {
    label: '채널 통계 뷰',
    sql: `SELECT * FROM v_channel_stats ORDER BY msg_count DESC;`
  },
  {
    label: '유저별 보낸 메시지 수',
    sql: `SELECT IFNULL(u.name, '(탈퇴한 사용자)') AS 보낸사람, COUNT(*) AS 메시지수
FROM messages m
LEFT JOIN users u ON m.user_id = u.user_id
GROUP BY m.user_id
ORDER BY 메시지수 DESC;`
  },
  {
    label: '최근 메시지 50개 실행 계획',
    sql: `EXPLAIN QUERY PLAN
SELECT * FROM messages
WHERE channel_id = 1
ORDER BY created_at DESC
LIMIT 50;`
  },
  {
    label: '메시지 검색 (LIKE)',
    sql: `SELECT c.channel_name AS 채널,
       IFNULL(u.name, '(탈퇴한 사용자)') AS 보낸사람,
       m.content AS 내용,
       m.created_at AS 시간
FROM messages m
JOIN channels c   ON m.channel_id = c.channel_id
LEFT JOIN users u ON m.user_id = u.user_id
WHERE m.content LIKE '%안녕%'
ORDER BY m.created_at DESC
LIMIT 50;`
  },
  {
    label: '검색 실행 계획 (인덱스 사용 여부)',
    sql: `EXPLAIN QUERY PLAN
SELECT * FROM messages
WHERE content LIKE '%안녕%'
ORDER BY created_at DESC
LIMIT 50;`
  },
  {
    label: '테이블·뷰·인덱스 목록',
    sql: `SELECT type, name, tbl_name FROM sqlite_master
WHERE name NOT LIKE 'sqlite_%'
ORDER BY type, name;`
  }
];
