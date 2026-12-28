-- 自助练习做完以后，登录用户点一下“好一点、差不多、更难受”，每做完一遍一行。
-- 只记做了哪个练习和选了哪一项，练习里写下的文字不在这里
CREATE TABLE practice_log (
    id         BIGINT      NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    -- 网页每做完一遍生成一个，重试和改选都落在同一行
    client_key VARCHAR(64) NOT NULL,
    -- 和网址里的名字一样，如 "breathing"
    practice   VARCHAR(40) NOT NULL,
    -- BETTER、SAME、WORSE
    feeling    VARCHAR(8)  NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_practice_log_key UNIQUE (user_id, client_key),
    CONSTRAINT fk_practice_log_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_practice_log_user_time ON practice_log (user_id, created_at);
