-- 测评复核记录：谁、什么资质、哪天、看的是哪个版本和哪些语言、结论是什么。只加不改，最新一条说了算。
-- 正式环境里，某种语言没有通过的记录，这种语言就不开放
CREATE TABLE quiz_review (
    id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    -- 测评代码；双人关系测评是 pair
    slug          VARCHAR(40)  NOT NULL,
    version       VARCHAR(20)  NOT NULL,
    -- 看过的语言，逗号分隔，如 zh-Hans,ja
    langs         VARCHAR(40)  NOT NULL,
    -- 当时这些语言的正文的指纹，用来提醒“复核后文字改过”
    fingerprint   CHAR(64)     NOT NULL,
    reviewer_name VARCHAR(40)  NOT NULL,
    qualification VARCHAR(80)  NOT NULL,
    reviewed_on   DATE         NOT NULL,
    -- APPROVED 可以开放，CHANGES 需要修改
    conclusion    VARCHAR(10)  NOT NULL,
    -- 只在运营后台显示
    note          VARCHAR(500),
    -- 登记的人。账号注销后记录还在
    recorded_by   BIGINT,
    created_at    DATETIME(6)  NOT NULL,
    CONSTRAINT fk_quiz_review_user FOREIGN KEY (recorded_by) REFERENCES app_user (id) ON DELETE SET NULL
);
CREATE INDEX idx_quiz_review_slug ON quiz_review (slug, id);

-- 临时下线的测评，四种语言一起。已经做过的人仍然看得到自己的结果
CREATE TABLE quiz_pause (
    slug      VARCHAR(40) NOT NULL PRIMARY KEY,
    paused_by BIGINT,
    paused_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_quiz_pause_user FOREIGN KEY (paused_by) REFERENCES app_user (id) ON DELETE SET NULL
);
