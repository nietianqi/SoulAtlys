-- 「我的画像」里本人对特点的改动：不想放在画像里的、换成自己说法的，以及近期想改善的一件事（tag = 'GOAL'）。
-- 特点本身不存，每次按最近的测评结果算
CREATE TABLE portrait_note (
    user_id    BIGINT       NOT NULL,
    -- 如 "intimacy.PURSUE"、"big-five.E.HIGH"
    tag        VARCHAR(60)  NOT NULL,
    hidden     BOOLEAN      NOT NULL DEFAULT FALSE,
    words      VARCHAR(100),
    updated_at DATETIME(6)  NOT NULL,
    PRIMARY KEY (user_id, tag),
    CONSTRAINT fk_portrait_note_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
