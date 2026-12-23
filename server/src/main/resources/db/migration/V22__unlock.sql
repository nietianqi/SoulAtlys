-- 单次付费或看广告解锁（三张牌阵、AI 追问、测评深度报告）。

-- 单次付费的订单。没有预约，和 payment_order 分开记，互不影响
CREATE TABLE unlock_order (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_no        VARCHAR(20)  NOT NULL,
    user_id         BIGINT       NOT NULL,
    item            VARCHAR(10)  NOT NULL,
    -- 深度报告写测评的编号，其余为空字符串
    target          VARCHAR(40)  NOT NULL,
    amount          INT          NOT NULL,
    -- WAITING 等付款，PAID 已付，CLOSED 没付就关了，REVIEW 实收和订单对不上
    status          VARCHAR(10)  NOT NULL,
    channel         VARCHAR(10)  NOT NULL,
    channel_ref     VARCHAR(255),
    channel_pay     VARCHAR(255),
    paid_amount     INT          NOT NULL DEFAULT 0,
    -- 需要财务处理的原因：MISMATCH 金额不符，DISPUTE 持卡人提出争议，REFUND 退款失败
    issue           VARCHAR(10),
    alerted         BOOLEAN      NOT NULL DEFAULT FALSE,
    -- 只有全额退款。refund_state：PENDING 等渠道结果，DONE 已退，FAILED 转人工
    refund_no       VARCHAR(20),
    refund_state    VARCHAR(10),
    refund_ref      VARCHAR(255),
    refund_tries    INT          NOT NULL DEFAULT 0,
    refund_round    INT          NOT NULL DEFAULT 0,
    refund_tried_at DATETIME(6),
    handled_by      BIGINT,
    handled_note    VARCHAR(200),
    created_at      DATETIME(6)  NOT NULL,
    paid_at         DATETIME(6),
    updated_at      DATETIME(6)  NOT NULL,
    CONSTRAINT uk_unlock_order_no UNIQUE (order_no),
    CONSTRAINT fk_unlock_order_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);
CREATE INDEX idx_unlock_order_open ON unlock_order (status, created_at);
CREATE INDEX idx_unlock_order_paid ON unlock_order (paid_at);

-- 看广告的记录。只记看的是为了解锁什么、什么时候看完，不记广告内容
CREATE TABLE ad_view (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    ticket     VARCHAR(36) NOT NULL,
    user_id    BIGINT      NOT NULL,
    item       VARCHAR(10) NOT NULL,
    target     VARCHAR(40) NOT NULL,
    provider   VARCHAR(10) NOT NULL,
    -- 从 started_at 算起，最少过这么多秒才能领取
    seconds    INT         NOT NULL,
    started_at DATETIME(6) NOT NULL,
    done_at    DATETIME(6),
    CONSTRAINT uk_ad_view_ticket UNIQUE (ticket),
    CONSTRAINT fk_ad_view_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);
CREATE INDEX idx_ad_view_user ON ad_view (user_id, done_at);
CREATE INDEX idx_ad_view_done ON ad_view (done_at);

-- 解锁结果。uses=0 表示期限内随便看；大于 0 表示能用几次
CREATE TABLE unlock_grant (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    item       VARCHAR(10) NOT NULL,
    target     VARCHAR(40) NOT NULL,
    -- PAID 付费，AD 看广告，MEMBER 会员期间看过的报告
    via        VARCHAR(10) NOT NULL,
    uses       INT         NOT NULL,
    used       INT         NOT NULL DEFAULT 0,
    order_id   BIGINT,
    ad_id      BIGINT,
    revoked    BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at DATETIME(6) NOT NULL,
    expires_at DATETIME(6),
    CONSTRAINT uk_unlock_grant_order UNIQUE (order_id),
    CONSTRAINT uk_unlock_grant_ad UNIQUE (ad_id),
    CONSTRAINT fk_unlock_grant_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);
CREATE INDEX idx_unlock_grant_user ON unlock_grant (user_id, item, target);

-- 用单次解锁的次数追问时，记下用的是哪一份
ALTER TABLE reading_meter ADD COLUMN grant_id BIGINT;
