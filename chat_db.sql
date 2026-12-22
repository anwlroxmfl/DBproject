-- =====================================================================
--  미니 Discord 채팅 DB (chat_db)
--  처음부터 끝까지 한 번에 실행해도 오류가 나지 않도록 작성함 (MySQL 8.0)
--  ※ 6-1(10만 건)과 6-3(INSERT 속도 비교)을 포함하므로 실행에 수 초가 걸림
-- =====================================================================

SET NAMES utf8mb4;   -- 한글 깨짐(1064) 방지: 클라이언트 문자셋을 utf8mb4로 맞춤

DROP DATABASE IF EXISTS chat_db;
CREATE DATABASE chat_db DEFAULT CHARACTER SET utf8mb4;
USE chat_db;


-- =====================================================================
--  ② CREATE TABLE  (부모 → 자식 순서로 생성해야 FK 오류 1824가 나지 않음)
-- =====================================================================

-- 사용자
CREATE TABLE users (
    user_id   INT         NOT NULL AUTO_INCREMENT,
    name      VARCHAR(50) NOT NULL,
    join_date DATE        NOT NULL DEFAULT (CURRENT_DATE),
    PRIMARY KEY (user_id)
);

-- 채널 (서버가 다르면 같은 이름이 있을 수 있어 UNIQUE는 걸지 않음)
CREATE TABLE channels (
    channel_id   INT         NOT NULL AUTO_INCREMENT,
    channel_name VARCHAR(50) NOT NULL,
    PRIMARY KEY (channel_id)
);

-- 채널 가입 명부: users ↔ channels 다대다 연결 테이블
-- 복합 PK로 같은 사람이 같은 채널에 중복 가입하는 것을 막음(위반 시 1062)
CREATE TABLE channel_member (
    user_id    INT NOT NULL,
    channel_id INT NOT NULL,
    PRIMARY KEY (user_id, channel_id),
    FOREIGN KEY (user_id)    REFERENCES users(user_id)       ON DELETE CASCADE,
    FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE
);

-- 메시지: 채널 삭제 시 함께 삭제, 유저 탈퇴 시 메시지는 남기고 작성자만 NULL
CREATE TABLE messages (
    msg_id     BIGINT        NOT NULL AUTO_INCREMENT,
    channel_id INT           NOT NULL,
    user_id    INT           NULL,
    content    VARCHAR(2000) NOT NULL,
    created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (msg_id),
    FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(user_id)       ON DELETE SET NULL
);


-- =====================================================================
--  ③ INSERT 샘플 데이터 (부모 테이블 먼저 → FK 오류 1452 방지)
-- =====================================================================

INSERT INTO users (name, join_date) VALUES
('김철수', '2026-09-01'),
('이영희', '2026-09-03'),
('박민수', '2026-09-10'),
('최지은', '2026-10-02'),
('정하늘', '2026-10-15'),
('한도윤', '2026-11-20');   -- 어느 채널에도 가입하지 않음 (프로시저 거부 테스트용)

INSERT INTO channels (channel_name) VALUES
('일반'), ('공지'), ('게임'), ('DB스터디'), ('잡담');

INSERT INTO channel_member (user_id, channel_id) VALUES
(1, 1), (1, 2), (1, 4),
(2, 1), (2, 3), (2, 4),
(3, 1), (3, 3),
(4, 1), (4, 4), (4, 5),
(5, 1), (5, 5);

INSERT INTO messages (channel_id, user_id, content, created_at) VALUES
(1, 1, '다들 안녕하세요!',               '2026-12-01 09:00:00'),
(1, 2, '안녕하세요 반가워요',             '2026-12-01 09:01:30'),
(1, 3, '오늘 날씨 좋네요',               '2026-12-01 09:05:00'),
(2, 1, '[공지] 기말 프로젝트 마감은 12/20', '2026-12-02 10:00:00'),
(3, 2, '오늘 저녁 게임 하실 분?',         '2026-12-02 19:00:00'),
(3, 3, '저요! 8시 어때요?',              '2026-12-02 19:02:00'),
(4, 1, 'JOIN 문법 질문 있어요',           '2026-12-03 14:00:00'),
(4, 4, 'ON 뒤에 연결 조건을 쓰면 돼요',    '2026-12-03 14:03:00'),
(4, 2, '복합 인덱스도 같이 공부해요',      '2026-12-03 14:10:00'),
(5, 4, '점심 뭐 먹지',                   '2026-12-04 12:00:00'),
(5, 5, '학식 가요',                      '2026-12-04 12:01:00'),
(1, 5, '잘 부탁드립니다~',               '2026-12-04 15:00:00');

-- [일부러 오류 내 보기] 실행이 멈추므로 주석 처리함. 보고서 "문제 해결 과정" 참고
-- INSERT INTO channel_member VALUES (1, 1);                              -- 1062 중복 키
-- INSERT INTO messages (channel_id, user_id, content) VALUES (99, 1, 'hi'); -- 1452 FK 위반


-- =====================================================================
--  ④ JOIN 조회
-- =====================================================================

-- 4-1. 'DB스터디' 채널 대화 내역 (3개 테이블 JOIN)
--      탈퇴한 사용자(user_id = NULL)의 메시지도 보이도록 users는 LEFT JOIN
SELECT c.channel_name AS 채널,
       IFNULL(u.name, '(탈퇴한 사용자)') AS 보낸사람,
       m.content AS 내용,
       m.created_at AS 시간
FROM messages m
JOIN channels c   ON m.channel_id = c.channel_id
LEFT JOIN users u ON m.user_id = u.user_id
WHERE c.channel_name = 'DB스터디'
ORDER BY m.created_at;

-- 4-2. 유저별 가입 채널 수 (가입 채널이 없는 사람도 0으로 표시)
--      COUNT(*)를 쓰면 한도윤이 1로 잘못 나오므로 COUNT(cm.channel_id) 사용
SELECT u.name AS 이름, COUNT(cm.channel_id) AS 가입채널수
FROM users u
LEFT JOIN channel_member cm ON u.user_id = cm.user_id
GROUP BY u.user_id, u.name
ORDER BY 가입채널수 DESC;

-- 4-3. 메시지 검색: 내용에 '인덱스'가 들어간 메시지 (LIKE '%단어%')
SELECT c.channel_name AS 채널,
       IFNULL(u.name, '(탈퇴한 사용자)') AS 보낸사람,
       m.content AS 내용,
       m.created_at AS 시간
FROM messages m
JOIN channels c   ON m.channel_id = c.channel_id
LEFT JOIN users u ON m.user_id = u.user_id
WHERE m.content LIKE '%인덱스%'
ORDER BY m.created_at DESC;


-- =====================================================================
--  ⑤ 뷰 · 저장 프로시저
-- =====================================================================

-- 5-1. 뷰: 채널별 메시지 수 + 마지막 메시지 시각
CREATE VIEW v_channel_stats AS
SELECT c.channel_id,
       c.channel_name,
       COUNT(m.msg_id)   AS msg_count,
       MAX(m.created_at) AS last_msg_at
FROM channels c
LEFT JOIN messages m ON c.channel_id = m.channel_id
GROUP BY c.channel_id, c.channel_name;

-- 5-2. 프로시저: 메시지 보내기 (트랜잭션, 채널 멤버가 아니면 거부)
--      거부 시 SIGNAL(오류)을 쓰면 스크립트 실행이 멈추므로 OUT 변수로 결과를 돌려줌
DELIMITER //
CREATE PROCEDURE send_message(
    IN  p_user_id    INT,
    IN  p_channel_id INT,
    IN  p_content    VARCHAR(2000),
    OUT p_result     VARCHAR(100)
)
BEGIN
    DECLARE v_is_member INT DEFAULT 0;

    -- 중간에 어떤 오류든 나면 전부 취소
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = '실패: 오류가 발생해 취소됨';
    END;

    START TRANSACTION;

    SELECT COUNT(*) INTO v_is_member
    FROM channel_member
    WHERE user_id = p_user_id AND channel_id = p_channel_id;

    IF v_is_member = 0 THEN
        ROLLBACK;
        SET p_result = '거부: 채널 멤버가 아님';
    ELSE
        INSERT INTO messages (channel_id, user_id, content)
        VALUES (p_channel_id, p_user_id, p_content);
        COMMIT;
        SET p_result = CONCAT('성공: msg_id=', LAST_INSERT_ID());
    END IF;
END //
DELIMITER ;

-- 실행 확인
CALL send_message(1, 4, '프로시저로 보낸 메시지', @r);
SELECT @r AS 결과;                       -- 성공: msg_id=13
CALL send_message(6, 1, '저도 끼워주세요', @r);
SELECT @r AS 결과;                       -- 거부: 채널 멤버가 아님
SELECT * FROM v_channel_stats ORDER BY msg_count DESC;


-- =====================================================================
--  ⑥ 최적화 실험
-- =====================================================================

-- ---------------------------------------------------------------------
-- 6-1. 프로시저 + WHILE로 메시지 10만 건 더미 데이터 생성
--      채널 멤버 쌍 중에서 랜덤으로 골라 "멤버만 메시지를 보낸다" 규칙 유지
--      시간은 최근 90일 안에서 랜덤 (모두 같으면 정렬 실험이 의미 없음)
-- ---------------------------------------------------------------------
DELIMITER //
CREATE PROCEDURE make_dummy(IN p_n INT)
BEGIN
    DECLARE i INT DEFAULT 0;
    DECLARE v_cnt INT;
    DECLARE v_pick INT;
    DECLARE v_uid INT;
    DECLARE v_cid INT;

    SELECT COUNT(*) INTO v_cnt FROM channel_member;

    START TRANSACTION;              -- 한 번에 COMMIT해서 빠르게 (6-3에서 이유 확인)
    WHILE i < p_n DO
        SET v_pick = FLOOR(RAND() * v_cnt);          -- 0 ~ (멤버 쌍 수 - 1)
        SELECT user_id, channel_id INTO v_uid, v_cid
        FROM channel_member
        ORDER BY user_id, channel_id
        LIMIT v_pick, 1;

        INSERT INTO messages (channel_id, user_id, content, created_at)
        VALUES (v_cid, v_uid,
                CONCAT('더미 메시지 #', i),
                NOW() - INTERVAL FLOOR(RAND() * 90 * 24 * 3600) SECOND);
        SET i = i + 1;
    END WHILE;
    COMMIT;
END //
DELIMITER ;

CALL make_dummy(100000);
ANALYZE TABLE messages;            -- 인덱스 통계 갱신

SELECT COUNT(*) AS 전체메시지수 FROM messages;
SELECT channel_id, COUNT(*) AS 메시지수 FROM messages GROUP BY channel_id;

-- ---------------------------------------------------------------------
-- 6-2. "채널 최근 메시지 50개" EXPLAIN 비교
--      반드시 A → B → C 순서로 실행할 것
--      (C에서 복합 인덱스를 만들면 MySQL이 FK 자동 인덱스 channel_id를 지워서
--       그 뒤에 A를 실행하면 1176 오류가 남)
-- ---------------------------------------------------------------------

-- A. 인덱스 없음 (FK 자동 인덱스를 힌트로 무시) → type=ALL, Using filesort
EXPLAIN
SELECT * FROM messages IGNORE INDEX (channel_id)
WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50;

EXPLAIN ANALYZE
SELECT * FROM messages IGNORE INDEX (channel_id)
WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50;

-- B. FK 자동 인덱스(channel_id)만 사용 → type=ref, Using filesort
EXPLAIN
SELECT * FROM messages
WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50;

EXPLAIN ANALYZE
SELECT * FROM messages
WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50;

-- C. (channel_id, created_at) 복합 인덱스 생성 후 → type=ref, Backward index scan
CREATE INDEX idx_channel_created ON messages (channel_id, created_at);

EXPLAIN
SELECT * FROM messages
WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50;

EXPLAIN ANALYZE
SELECT * FROM messages
WHERE channel_id = 1 ORDER BY created_at DESC LIMIT 50;

SHOW INDEX FROM messages;          -- channel_id 인덱스가 사라지고 복합 인덱스가 대신함

-- D. 메시지 검색 LIKE '%단어%' → 앞에 %가 있으면 인덱스로 찾아갈 수 없어 type=ALL
EXPLAIN
SELECT * FROM messages
WHERE content LIKE '%#77777%' ORDER BY created_at DESC LIMIT 50;

EXPLAIN ANALYZE
SELECT * FROM messages
WHERE content LIKE '%#77777%' ORDER BY created_at DESC LIMIT 50;

-- ---------------------------------------------------------------------
-- 6-3. 1만 건 INSERT: autocommit(매번 COMMIT) vs 한 번에 COMMIT
-- ---------------------------------------------------------------------
DELIMITER //
CREATE PROCEDURE bulk_insert(IN p_n INT, IN p_use_tx BOOLEAN)
BEGIN
    DECLARE i INT DEFAULT 0;
    IF p_use_tx THEN
        START TRANSACTION;
    END IF;
    WHILE i < p_n DO
        INSERT INTO messages (channel_id, user_id, content)
        VALUES (1, 1, CONCAT('속도 테스트 #', i));
        SET i = i + 1;
    END WHILE;
    IF p_use_tx THEN
        COMMIT;
    END IF;
END //
DELIMITER ;

SET @t = NOW(6);
CALL bulk_insert(10000, FALSE);
SELECT 'autocommit' AS 방식, TIMESTAMPDIFF(MICROSECOND, @t, NOW(6)) / 1000 AS ms;

SET @t = NOW(6);
CALL bulk_insert(10000, TRUE);
SELECT '한 번에 COMMIT' AS 방식, TIMESTAMPDIFF(MICROSECOND, @t, NOW(6)) / 1000 AS ms;

-- ---------------------------------------------------------------------
-- 6-4. 읽기 전용 사용자 (SELECT 권한만 부여)
--      DROP DATABASE로는 사용자가 지워지지 않으므로 먼저 DROP USER IF EXISTS
--      (없으면 재실행 시 CREATE USER에서 1396 오류)
-- ---------------------------------------------------------------------
DROP USER IF EXISTS 'chat_reader'@'localhost';
CREATE USER 'chat_reader'@'localhost' IDENTIFIED BY 'Reader1234!';
GRANT SELECT ON chat_db.* TO 'chat_reader'@'localhost';
SHOW GRANTS FOR 'chat_reader'@'localhost';

-- [chat_reader로 따로 접속해서 테스트] 이 파일 안에서는 실행하지 않음
-- SELECT * FROM v_channel_stats;                                     -- 성공
-- INSERT INTO messages (channel_id, user_id, content) VALUES (1,1,'x'); -- 1142 거부
-- DELETE FROM users;                                                 -- 1142 거부
-- CALL send_message(1, 1, 'x', @r);                                  -- 1370 거부
