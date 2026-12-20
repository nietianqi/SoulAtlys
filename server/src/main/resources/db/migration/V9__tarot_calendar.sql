-- 每天可主动收藏当天的一张牌。移除收藏不改动每日抽取额度。
CREATE TABLE tarot_saved (
    user_id BIGINT NOT NULL,
    tokyo_date DATE NOT NULL,
    card_code VARCHAR(64) NOT NULL,
    PRIMARY KEY (user_id, tokyo_date),
    CONSTRAINT fk_tarot_saved_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
);
