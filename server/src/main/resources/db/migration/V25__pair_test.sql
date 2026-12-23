-- 双人关系测评：两个人各自作答，都同意后才看得到共同报告。原始答案只用来算每一项偏哪边，不给对方看。
CREATE TABLE pair_test (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    -- 邀请链接里的编号。对方答完以后作废（置空）
    code       VARCHAR(40),
    -- PARTNER 情侣，SPOUSE 夫妻，FRIEND 朋友，FAMILY 家人
    relation   VARCHAR(10)  NOT NULL,
    version    INT          NOT NULL,
    owner_id   BIGINT       NOT NULL,
    owner_name VARCHAR(20)  NOT NULL,
    -- 逗号分开的选项序号
    owner_answers VARCHAR(100) NOT NULL,
    owner_agree   BOOLEAN   NOT NULL DEFAULT FALSE,
    guest_id   BIGINT,
    guest_name VARCHAR(20),
    guest_answers VARCHAR(100),
    guest_agree   BOOLEAN   NOT NULL DEFAULT FALSE,
    joined_at  DATETIME(6),
    created_at DATETIME(6)  NOT NULL,
    -- 邀请链接的有效期
    expires_at DATETIME(6)  NOT NULL,
    CONSTRAINT uq_pair_test_code UNIQUE (code),
    CONSTRAINT fk_pair_test_owner FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE,
    CONSTRAINT fk_pair_test_guest FOREIGN KEY (guest_id) REFERENCES app_user (id)
);
CREATE INDEX idx_pair_test_owner ON pair_test (owner_id);
CREATE INDEX idx_pair_test_guest ON pair_test (guest_id);
