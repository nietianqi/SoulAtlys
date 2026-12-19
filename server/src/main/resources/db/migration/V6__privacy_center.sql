-- 隐私中心（PRD F13）：重新验证身份、个人导出、注销。同时兼容 MySQL 8 和 H2。

-- 账号状态：ACTIVE 正常、CLOSED 已注销。注销后邮箱换成占位值，同一邮箱以后可以重新注册为新账号，
-- 旧会话、旧导出链接都不能恢复
ALTER TABLE app_user ADD COLUMN status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE app_user ADD COLUMN closed_at DATETIME(6);

-- 导出和注销前的重新验证：邮箱验证码通过后发一个 10 分钟内有效的凭证，注销用过即作废
CREATE TABLE reauth_token (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    token_hash CHAR(64)    NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    used       BOOLEAN     NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_reauth_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_reauth_token_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);

-- 个人导出：只存用户选的范围，文件在下载时按本人当前数据生成，不另存副本。
-- code 是随机编号，下载时再核对归属；最长 24 小时，注销时立即删除
CREATE TABLE data_export (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    code       VARCHAR(32)  NOT NULL,
    scopes     VARCHAR(100) NOT NULL,
    date_from  DATE,
    date_to    DATE,
    created_at DATETIME(6)  NOT NULL,
    expires_at DATETIME(6)  NOT NULL,
    CONSTRAINT uk_data_export_code UNIQUE (code),
    CONSTRAINT fk_data_export_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_data_export_user ON data_export (user_id, created_at);

-- 注销工单：凭工单号和原邮箱（只存哈希）查询进度。
-- status 为 DONE 已完成，或 PROCESSING 处理中（还有未完成的预约、确认中的付款或未退完的款，由客服按成交规则处理）
CREATE TABLE account_closure (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    ticket     VARCHAR(16)  NOT NULL,
    user_id    BIGINT       NOT NULL,
    email_hash CHAR(64)     NOT NULL,
    status     VARCHAR(12)  NOT NULL,
    open_items VARCHAR(500),
    created_at DATETIME(6)  NOT NULL,
    done_at    DATETIME(6),
    done_by    BIGINT,
    CONSTRAINT uk_account_closure_ticket UNIQUE (ticket),
    CONSTRAINT fk_account_closure_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);
CREATE INDEX idx_account_closure_status ON account_closure (status, created_at);
