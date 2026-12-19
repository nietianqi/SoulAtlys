-- 阶段二（M2：倾诉与咨询，PRD F08–F11）和阶段三（M3：社区，PRD F07）的表结构。
-- 同时兼容 MySQL 8 和 H2（MODE=MySQL）。时间一律存 UTC，金额一律为日元整数。

-- 后台角色：MODERATOR 版主、SUPPORT 客服。服务者身份另见 provider.user_id
ALTER TABLE app_user ADD COLUMN roles VARCHAR(100) NOT NULL DEFAULT '';

-- 倾听师（LISTENER）和咨询师（COUNSELOR）
CREATE TABLE provider (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id         BIGINT,
    kind            VARCHAR(12)   NOT NULL,
    name            VARCHAR(60)   NOT NULL,
    region          VARCHAR(8)    NOT NULL,
    languages       VARCHAR(60)   NOT NULL,
    modes           VARCHAR(30)   NOT NULL,
    directions      VARCHAR(120)  NOT NULL,
    bio             VARCHAR(4000) NOT NULL,
    limits          VARCHAR(4000) NOT NULL,
    qualification   VARCHAR(100),
    issuer          VARCHAR(120),
    verified_on     DATE,
    expires_on      DATE,
    training_on     DATE,
    supervision_due DATE,
    certified_reply BOOLEAN       NOT NULL,
    status          VARCHAR(12)   NOT NULL,
    created_at      DATETIME(6)   NOT NULL,
    CONSTRAINT uk_provider_user UNIQUE (user_id),
    CONSTRAINT fk_provider_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);

-- 档期。同一时段跨语种共用；状态 OPEN 可约、LOCKED 锁定、BOOKED 已约、OFF 停用
CREATE TABLE service_slot (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id BIGINT      NOT NULL,
    starts_at   DATETIME(6) NOT NULL,
    ends_at     DATETIME(6) NOT NULL,
    status      VARCHAR(10) NOT NULL,
    booking_id  BIGINT,
    lock_until  DATETIME(6),
    CONSTRAINT uk_service_slot UNIQUE (provider_id, starts_at),
    CONSTRAINT fk_service_slot_provider FOREIGN KEY (provider_id) REFERENCES provider (id)
);
CREATE INDEX idx_service_slot_time ON service_slot (starts_at, status);

CREATE TABLE booking (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    code              VARCHAR(16)  NOT NULL,
    user_id           BIGINT       NOT NULL,
    provider_id       BIGINT       NOT NULL,
    slot_id           BIGINT       NOT NULL,
    kind              VARCHAR(12)  NOT NULL,
    lang              VARCHAR(10)  NOT NULL,
    mode              VARCHAR(8)   NOT NULL,
    direction         VARCHAR(16),
    source            VARCHAR(12)  NOT NULL,
    price             INT          NOT NULL,
    minutes           INT          NOT NULL,
    starts_at         DATETIME(6)  NOT NULL,
    ends_at           DATETIME(6)  NOT NULL,
    status            VARCHAR(20)  NOT NULL,
    lock_until        DATETIME(6)  NOT NULL,
    terms             VARCHAR(30)  NOT NULL,
    reschedules_used  INT          NOT NULL,
    share_text        VARCHAR(300),
    share_revoked     BOOLEAN      NOT NULL,
    crisis            BOOLEAN      NOT NULL,
    referral          BOOLEAN      NOT NULL,
    absent_party      VARCHAR(10),
    effective_minutes INT,
    provider_amount   INT,
    platform_amount   INT,
    settlement        VARCHAR(10)  NOT NULL,
    reminded          VARCHAR(20)  NOT NULL,
    created_at        DATETIME(6)  NOT NULL,
    updated_at        DATETIME(6)  NOT NULL,
    CONSTRAINT uk_booking_code UNIQUE (code),
    CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES app_user (id),
    CONSTRAINT fk_booking_provider FOREIGN KEY (provider_id) REFERENCES provider (id)
);
CREATE INDEX idx_booking_user ON booking (user_id, starts_at);
CREATE INDEX idx_booking_provider ON booking (provider_id, starts_at);
CREATE INDEX idx_booking_status ON booking (status, starts_at);

-- 每次扣款一个订单。状态 CONFIRMING 确认中、PAID 已支付、FAILED 失败
CREATE TABLE payment_order (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_no   VARCHAR(24) NOT NULL,
    user_id    BIGINT      NOT NULL,
    booking_id BIGINT      NOT NULL,
    amount     INT         NOT NULL,
    currency   CHAR(3)     NOT NULL,
    method     VARCHAR(12) NOT NULL,
    status     VARCHAR(12) NOT NULL,
    refunded   INT         NOT NULL,
    escalated  BOOLEAN     NOT NULL,
    created_at DATETIME(6) NOT NULL,
    paid_at    DATETIME(6),
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_payment_order_no UNIQUE (order_no),
    CONSTRAINT fk_payment_order_booking FOREIGN KEY (booking_id) REFERENCES booking (id)
);
CREATE INDEX idx_payment_order_booking ON payment_order (booking_id);

-- 支付渠道通知。按渠道的事件编号去重，重复通知只处理一次
CREATE TABLE payment_event (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_id    VARCHAR(64) NOT NULL,
    order_no    VARCHAR(24) NOT NULL,
    result      VARCHAR(12) NOT NULL,
    amount      INT         NOT NULL,
    currency    CHAR(3)     NOT NULL,
    received_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_payment_event UNIQUE (event_id)
);

-- 退款。同一订单的同一原因只退一次
CREATE TABLE refund (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    refund_no  VARCHAR(24) NOT NULL,
    order_id   BIGINT      NOT NULL,
    amount     INT         NOT NULL,
    reason     VARCHAR(20) NOT NULL,
    status     VARCHAR(10) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    done_at    DATETIME(6),
    CONSTRAINT uk_refund_no UNIQUE (refund_no),
    CONSTRAINT uk_refund_reason UNIQUE (order_id, reason),
    CONSTRAINT fk_refund_order FOREIGN KEY (order_id) REFERENCES payment_order (id)
);

-- 会谈室进出记录，只记时间，不录音录像
CREATE TABLE room_presence (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id   BIGINT      NOT NULL,
    party        VARCHAR(10) NOT NULL,
    joined_at    DATETIME(6) NOT NULL,
    last_seen_at DATETIME(6) NOT NULL,
    closed       BOOLEAN     NOT NULL,
    CONSTRAINT fk_room_presence_booking FOREIGN KEY (booking_id) REFERENCES booking (id)
);
CREATE INDEX idx_room_presence ON room_presence (booking_id, party);

-- 文字倾诉消息。结束后服务者端不可见，保存 30 日后删除
CREATE TABLE room_message (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT        NOT NULL,
    sender     VARCHAR(10)   NOT NULL,
    body       VARCHAR(1000) NOT NULL,
    created_at DATETIME(6)   NOT NULL,
    CONSTRAINT fk_room_message_booking FOREIGN KEY (booking_id) REFERENCES booking (id)
);
CREATE INDEX idx_room_message ON room_message (booking_id, created_at);

-- 会谈中出现迫切危险时通知值班人员
CREATE TABLE safety_alert (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    handled_at DATETIME(6)
);

-- 候补：只记录服务类型、会谈语言、方向和日期范围（东京日期）
CREATE TABLE waitlist (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT      NOT NULL,
    kind        VARCHAR(12) NOT NULL,
    lang        VARCHAR(10) NOT NULL,
    direction   VARCHAR(16),
    from_date   DATE        NOT NULL,
    to_date     DATE        NOT NULL,
    status      VARCHAR(10) NOT NULL,
    created_at  DATETIME(6) NOT NULL,
    notified_at DATETIME(6),
    CONSTRAINT fk_waitlist_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_waitlist_status ON waitlist (status, kind, lang);

-- 站内提醒。只存类型和参数，不存心事、帖子正文、会谈主题或分享内容
CREATE TABLE notification (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    kind       VARCHAR(30)  NOT NULL,
    params     VARCHAR(500) NOT NULL,
    link       VARCHAR(200),
    read_at    DATETIME(6),
    created_at DATETIME(6)  NOT NULL,
    CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_notification_user ON notification (user_id, created_at);

-- 社区单独的稳定昵称和头像，默认不复用私人资料
CREATE TABLE community_profile (
    user_id        BIGINT      NOT NULL PRIMARY KEY,
    nickname       VARCHAR(20) NOT NULL,
    avatar         VARCHAR(10) NOT NULL,
    notify_replies BOOLEAN     NOT NULL,
    created_at     DATETIME(6) NOT NULL,
    CONSTRAINT uk_community_nickname UNIQUE (nickname),
    CONSTRAINT fk_community_profile_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);

-- 帖子。状态 PENDING 待审、PUBLISHED 已公开、SUSPENDED 暂停公开、REJECTED 已驳回、DELETED 作者删除、REMOVED 违规下架
CREATE TABLE post (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    author_id     BIGINT        NOT NULL,
    request_id    VARCHAR(40)   NOT NULL,
    board         VARCHAR(16)   NOT NULL,
    kind          VARCHAR(8)    NOT NULL,
    want          VARCHAR(8),
    lang          VARCHAR(10)   NOT NULL,
    title         VARCHAR(80)   NOT NULL,
    body          VARCHAR(4000) NOT NULL,
    tags          VARCHAR(120)  NOT NULL,
    card          VARCHAR(500),
    status        VARCHAR(12)   NOT NULL,
    review_reason VARCHAR(40),
    version       INT           NOT NULL,
    published_at  DATETIME(6),
    created_at    DATETIME(6)   NOT NULL,
    updated_at    DATETIME(6)   NOT NULL,
    CONSTRAINT uk_post_request UNIQUE (author_id, request_id),
    CONSTRAINT fk_post_author FOREIGN KEY (author_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_post_list ON post (status, board, published_at);
CREATE INDEX idx_post_author ON post (author_id, created_at);

-- 修改公开帖时的新版本。审核通过前只展示旧版
CREATE TABLE post_revision (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    post_id    BIGINT        NOT NULL,
    title      VARCHAR(80)   NOT NULL,
    body       VARCHAR(4000) NOT NULL,
    tags       VARCHAR(120)  NOT NULL,
    status     VARCHAR(10)   NOT NULL,
    reason     VARCHAR(40),
    created_at DATETIME(6)   NOT NULL,
    decided_at DATETIME(6),
    CONSTRAINT fk_post_revision_post FOREIGN KEY (post_id) REFERENCES post (id) ON DELETE CASCADE
);

-- 评论。role 区分 USER 普通用户、MODERATOR 版主、COUNSELOR 认证咨询师
CREATE TABLE post_comment (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    post_id    BIGINT        NOT NULL,
    author_id  BIGINT        NOT NULL,
    reply_to   BIGINT,
    body       VARCHAR(1000) NOT NULL,
    role       VARCHAR(10)   NOT NULL,
    provider_id BIGINT,
    status     VARCHAR(10)   NOT NULL,
    created_at DATETIME(6)   NOT NULL,
    CONSTRAINT fk_post_comment_post FOREIGN KEY (post_id) REFERENCES post (id) ON DELETE CASCADE,
    CONSTRAINT fk_post_comment_author FOREIGN KEY (author_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_post_comment ON post_comment (post_id, created_at);

CREATE TABLE post_bookmark (
    user_id    BIGINT      NOT NULL,
    post_id    BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (user_id, post_id)
);

CREATE TABLE community_follow (
    follower_id BIGINT      NOT NULL,
    followee_id BIGINT      NOT NULL,
    created_at  DATETIME(6) NOT NULL,
    PRIMARY KEY (follower_id, followee_id)
);

-- 拉黑后双方不能新增互动，列表隐藏对方内容
CREATE TABLE community_block (
    user_id    BIGINT      NOT NULL,
    blocked_id BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (user_id, blocked_id)
);

CREATE TABLE community_report (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    case_no     VARCHAR(24)  NOT NULL,
    reporter_id BIGINT       NOT NULL,
    target_type VARCHAR(10)  NOT NULL,
    target_id   BIGINT       NOT NULL,
    reason      VARCHAR(20)  NOT NULL,
    note        VARCHAR(500),
    status      VARCHAR(10)  NOT NULL,
    decided_by  BIGINT,
    decided_at  DATETIME(6),
    created_at  DATETIME(6)  NOT NULL,
    CONSTRAINT uk_community_report_case UNIQUE (case_no)
);
CREATE INDEX idx_community_report_status ON community_report (status, created_at);

-- 审核、处置和撤销的经办记录
CREATE TABLE moderation_log (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_id    BIGINT      NOT NULL,
    target_type VARCHAR(10) NOT NULL,
    target_id   BIGINT      NOT NULL,
    action      VARCHAR(12) NOT NULL,
    reason      VARCHAR(40),
    created_at  DATETIME(6) NOT NULL
);
