-- 塔罗牌阵。每个牌阵在一个周期（一天、一周或十二个月）里只有一副牌，抽过的可以一直回看。
CREATE TABLE spread_draw (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    -- 牌阵的编号，见 Spread
    spread      VARCHAR(10)  NOT NULL,
    -- 周期的第一天（东京日期）
    start_date  DATE         NOT NULL,
    -- FULL 全部 78 张，MAJOR 只用 22 张大牌
    deck        VARCHAR(10)  NOT NULL,
    reversals   BOOLEAN      NOT NULL,
    -- 按位置排好的牌，编号后面加 r 表示逆位，如 17,6r,14
    cards       VARCHAR(80)  NOT NULL,
    question    VARCHAR(200),
    created_at  DATETIME(6)  NOT NULL,
    CONSTRAINT uk_spread_draw UNIQUE (user_id, spread, start_date),
    CONSTRAINT fk_spread_draw_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);
CREATE INDEX idx_spread_draw_user ON spread_draw (user_id, created_at);

-- 以前的“今日三张牌阵”记在每日用量里，搬过来成为“现状·感受·下一步”
INSERT INTO spread_draw (user_id, spread, start_date, deck, reversals, cards, created_at)
SELECT u.id, 'NOW', d.tokyo_date, 'MAJOR', FALSE, d.detail, d.tokyo_date
FROM daily_usage d JOIN app_user u ON d.subject_key = CONCAT('u:', u.id)
WHERE d.kind = 'TAROT_THREE' AND d.detail IS NOT NULL;
DELETE FROM daily_usage WHERE kind = 'TAROT_THREE';
