-- 阶段一（M1：占卜、测评、记录）的表结构。
-- 同时兼容 MySQL 8 和 H2（MODE=MySQL，用于测试）。时间一律存 UTC。

CREATE TABLE app_user (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    email             VARCHAR(254) NOT NULL,
    display_name      VARCHAR(40)  NOT NULL,
    locale            VARCHAR(10)  NOT NULL,
    terms_accepted_at DATETIME(6)  NOT NULL,
    created_at        DATETIME(6)  NOT NULL,
    CONSTRAINT uk_app_user_email UNIQUE (email)
);

CREATE TABLE login_code (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    email      VARCHAR(254) NOT NULL,
    code_hash  CHAR(64)     NOT NULL,
    expires_at DATETIME(6)  NOT NULL,
    attempts   INT          NOT NULL,
    consumed   BOOLEAN      NOT NULL,
    created_at DATETIME(6)  NOT NULL
);
CREATE INDEX idx_login_code_email ON login_code (email, created_at);

CREATE TABLE session_token (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    token_hash CHAR(64)    NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_session_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_session_token_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);

-- 每日一牌、答案之书的次数。subject_key 为 u:{用户id} 或 c:{设备编号}，tokyo_date 为东京日期
CREATE TABLE daily_usage (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    subject_key VARCHAR(80) NOT NULL,
    kind        VARCHAR(30) NOT NULL,
    tokyo_date  DATE        NOT NULL,
    used        INT         NOT NULL,
    CONSTRAINT uk_daily_usage UNIQUE (subject_key, kind, tokyo_date)
);

-- 游客只存次数和设备编号；登录用户另存逐题选择，用于记录与对比
CREATE TABLE quiz_attempt (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT,
    client_id    VARCHAR(64),
    quiz_slug    VARCHAR(60)  NOT NULL,
    quiz_version VARCHAR(20)  NOT NULL,
    answers      VARCHAR(100),
    counts       VARCHAR(200) NOT NULL,
    feedback     VARCHAR(16),
    created_at   DATETIME(6)  NOT NULL,
    CONSTRAINT fk_quiz_attempt_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_quiz_attempt_user ON quiz_attempt (user_id, quiz_slug, created_at);
CREATE INDEX idx_quiz_attempt_slug ON quiz_attempt (quiz_slug, created_at);

CREATE TABLE journal_entry (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT        NOT NULL,
    body         VARCHAR(2000) NOT NULL,
    mood         SMALLINT,
    source_kind  VARCHAR(16),
    source_label VARCHAR(200),
    created_at   DATETIME(6)   NOT NULL,
    CONSTRAINT fk_journal_entry_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_journal_entry_user ON journal_entry (user_id, created_at);
