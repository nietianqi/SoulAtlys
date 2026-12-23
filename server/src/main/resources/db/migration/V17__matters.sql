-- 问一件事：每件事一张牌，过几天回来说说后来怎么样了；有了新进展才能为同一件事再抽一张。
-- draw_key 由网页生成，牌由它算出，登录前后是同一张；保存重试时也用它认出是同一件事。
CREATE TABLE matter (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    draw_key   VARCHAR(40)  NOT NULL,
    scene      VARCHAR(12)  NOT NULL,
    question   VARCHAR(200),
    status     VARCHAR(8)   NOT NULL,
    -- 约好回来看看的东京日期；不约时为空
    ask_on     DATE,
    ask_mail   BOOLEAN      NOT NULL DEFAULT FALSE,
    ask_sent   BOOLEAN      NOT NULL DEFAULT FALSE,
    -- 每次修改加一，两台设备同时修改时用来发现冲突
    rev        INT          NOT NULL DEFAULT 0,
    created_at DATETIME(6)  NOT NULL,
    updated_at DATETIME(6)  NOT NULL,
    CONSTRAINT uk_matter_key UNIQUE (user_id, draw_key),
    CONSTRAINT fk_matter_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_matter_ask ON matter (ask_sent, ask_on);

CREATE TABLE matter_card (
    matter_id  BIGINT      NOT NULL,
    draw_no    INT         NOT NULL,
    card_code  VARCHAR(64) NOT NULL,
    tokyo_date DATE        NOT NULL,
    PRIMARY KEY (matter_id, draw_no),
    CONSTRAINT fk_matter_card FOREIGN KEY (matter_id) REFERENCES matter (id) ON DELETE CASCADE
);

-- 后来怎么样了：好转、没变化、更难、过去了，可以附一句话
CREATE TABLE matter_answer (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    matter_id  BIGINT       NOT NULL,
    draw_no    INT          NOT NULL,
    outcome    VARCHAR(8)   NOT NULL,
    note       VARCHAR(200),
    created_at DATETIME(6)  NOT NULL,
    CONSTRAINT fk_matter_answer FOREIGN KEY (matter_id) REFERENCES matter (id) ON DELETE CASCADE
);
CREATE INDEX idx_matter_answer ON matter_answer (matter_id, id);

-- 第二天回看昨天的牌：有没有共鸣。没回答时为空
ALTER TABLE daily_usage ADD COLUMN echo BOOLEAN NULL;

-- 是否自动记下每次占卜：还没问过时为空
ALTER TABLE app_user ADD COLUMN keep_readings BOOLEAN NULL;
