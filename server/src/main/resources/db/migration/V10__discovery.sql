-- 权益由可信的订阅系统写入，不从客户端接收会员标记。
CREATE TABLE spread_access (
    user_id BIGINT PRIMARY KEY,
    starts_at DATETIME(6) NOT NULL,
    ends_at DATETIME(6) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
);

-- 娱乐占卜师试点仅受理意向，不收证件，不开通心理服务角色。
CREATE TABLE reader_application (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    specialty VARCHAR(16) NOT NULL,
    lang VARCHAR(10) NOT NULL,
    status VARCHAR(16) NOT NULL,
    revision INT NOT NULL,
    submitted_at DATETIME(6) NOT NULL,
    reviewed_by BIGINT,
    reviewed_at DATETIME(6),
    FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
);
