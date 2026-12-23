-- 真实收款：渠道凭证、退款重试、给服务者打款的记录、服务者入驻申请。

-- channel 是收这笔钱的渠道；channel_ref 是收款页编号，channel_pay 是付款凭证编号，退款时要用。都不含支付资料
ALTER TABLE payment_order ADD COLUMN channel VARCHAR(10) NOT NULL DEFAULT 'MOCK';
ALTER TABLE payment_order ADD COLUMN channel_ref VARCHAR(255);
ALTER TABLE payment_order ADD COLUMN channel_pay VARCHAR(255);
ALTER TABLE payment_order ADD COLUMN disputed BOOLEAN NOT NULL DEFAULT FALSE;

-- 退款先登记，事务提交后才找渠道退；没有结果的隔一会儿再试
ALTER TABLE refund ADD COLUMN channel_ref VARCHAR(255);
ALTER TABLE refund ADD COLUMN tries INT NOT NULL DEFAULT 0;
ALTER TABLE refund ADD COLUMN tried_at DATETIME(6);

-- 给服务者打过的款。钱在线下转账，这里只记哪一期、多少、哪天转的；记错了可以撤销，撤销的留着
CREATE TABLE payout (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id  BIGINT       NOT NULL,
    period       VARCHAR(10)  NOT NULL,
    sessions     INT          NOT NULL,
    amount       INT          NOT NULL,
    paid_on      DATE         NOT NULL,
    note         VARCHAR(200) NOT NULL,
    created_by   BIGINT       NOT NULL,
    created_at   DATETIME(6)  NOT NULL,
    cancelled_by BIGINT,
    cancelled_at DATETIME(6),
    CONSTRAINT fk_payout_provider FOREIGN KEY (provider_id) REFERENCES provider (id)
);
ALTER TABLE booking ADD COLUMN payout_id BIGINT;

-- 财务对冻结款和退款做过什么
CREATE TABLE money_log (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT       NOT NULL,
    action     VARCHAR(20)  NOT NULL,
    note       VARCHAR(200) NOT NULL,
    actor_id   BIGINT       NOT NULL,
    created_at DATETIME(6)  NOT NULL,
    CONSTRAINT fk_money_log_booking FOREIGN KEY (booking_id) REFERENCES booking (id)
);

-- 倾听师和咨询师的入驻申请。每个账号一份，退回后可以改了再交
CREATE TABLE provider_application (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT        NOT NULL,
    kind          VARCHAR(12)   NOT NULL,
    name          VARCHAR(60)   NOT NULL,
    languages     VARCHAR(60)   NOT NULL,
    modes         VARCHAR(30)   NOT NULL,
    directions    VARCHAR(120)  NOT NULL,
    intro_lang    VARCHAR(10)   NOT NULL,
    intro         VARCHAR(2000) NOT NULL,
    limits        VARCHAR(1000) NOT NULL,
    qualification VARCHAR(100),
    issuer        VARCHAR(120),
    status        VARCHAR(10)   NOT NULL,
    reason        VARCHAR(20),
    revision      INT           NOT NULL,
    submitted_at  DATETIME(6)   NOT NULL,
    reviewed_by   BIGINT,
    reviewed_at   DATETIME(6),
    CONSTRAINT uk_provider_application_user UNIQUE (user_id),
    CONSTRAINT fk_provider_application_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
