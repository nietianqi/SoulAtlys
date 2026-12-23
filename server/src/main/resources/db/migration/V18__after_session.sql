-- 会谈结束后，本人约好几天后回来看看那件事怎么样了。只有本人能看到，服务者和运营都看不到。
CREATE TABLE booking_followup (
    booking_id  BIGINT      NOT NULL PRIMARY KEY,
    user_id     BIGINT      NOT NULL,
    -- 约好回来看看的东京日期；不约时为空
    ask_on      DATE,
    ask_mail    BOOLEAN     NOT NULL DEFAULT FALSE,
    ask_sent    BOOLEAN     NOT NULL DEFAULT FALSE,
    -- 最近一次回答：好转、没变化、更难、过去了
    outcome     VARCHAR(8),
    answered_at DATETIME(6),
    CONSTRAINT fk_followup_booking FOREIGN KEY (booking_id) REFERENCES booking (id) ON DELETE CASCADE,
    CONSTRAINT fk_followup_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_followup_ask ON booking_followup (ask_sent, ask_on);
CREATE INDEX idx_followup_due ON booking_followup (user_id, ask_on);

-- 候补可以只等某一位；为空时按条件等，和以前一样
ALTER TABLE waitlist ADD COLUMN provider_id BIGINT;

-- 危机提醒由谁处理、怎么处理的
ALTER TABLE safety_alert ADD COLUMN handled_by BIGINT;
ALTER TABLE safety_alert ADD COLUMN result VARCHAR(16);
CREATE INDEX idx_safety_alert_open ON safety_alert (booking_id, handled_at);
