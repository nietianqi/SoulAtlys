-- 自动重试沿用同一个幂等键。只有已经确认失败、由财务重开的退款才增加代次。
ALTER TABLE refund ADD COLUMN generation INT NOT NULL DEFAULT 0;
ALTER TABLE refund ADD COLUMN offline BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE payment_order ADD COLUMN finance_alerted BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX idx_payout_booking ON booking(payout_id);
CREATE INDEX idx_refund_retry ON refund(status, tried_at);
CREATE INDEX idx_settlement_queue ON booking(settlement, provider_id, starts_at);

CREATE TABLE supervision_log (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 provider_id BIGINT NOT NULL,
 previous_due DATE,
 new_due DATE NOT NULL,
 actor_id BIGINT NOT NULL,
 created_at DATETIME(6) NOT NULL
);
ALTER TABLE payout ADD COLUMN cancel_note VARCHAR(200);
ALTER TABLE money_log ADD COLUMN reference_no VARCHAR(32);
