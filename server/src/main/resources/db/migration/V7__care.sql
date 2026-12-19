-- 旧数据的候补方式为空，表示不限制；旧预约不可因新增字段自动获得分享权限。
ALTER TABLE waitlist ADD COLUMN mode VARCHAR(10);
ALTER TABLE waitlist ADD COLUMN exclude_id BIGINT;
ALTER TABLE booking ADD COLUMN share_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE booking ADD COLUMN fit VARCHAR(16);
ALTER TABLE quiz_attempt ADD COLUMN feedback_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE quiz_attempt ADD COLUMN feedback_reason VARCHAR(20);
CREATE INDEX idx_waitlist_owner ON waitlist(user_id, status, to_date);
