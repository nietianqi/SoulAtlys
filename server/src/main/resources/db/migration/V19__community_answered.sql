-- 有人接住：第一条回应、久等提醒、"有帮助"的感谢、社区里的危机提醒。
-- mail_reply 作者要不要在收到第一条回应时收邮件；answered_at 收到第一条他人回应的时间；nudged_at 久等提醒发给值班人员的时间
ALTER TABLE post ADD COLUMN mail_reply BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE post ADD COLUMN answered_at DATETIME(6);
ALTER TABLE post ADD COLUMN nudged_at DATETIME(6);

-- 已经有人回应过的帖子补上时间，免得下一条回应被当成第一条
UPDATE post SET answered_at = (
    SELECT MIN(c.created_at) FROM post_comment c
    WHERE c.post_id = post.id AND c.status = 'VISIBLE' AND c.author_id <> post.author_id);

-- 是否已经告诉过回应的人"有帮助"，取消再标记不重复通知
ALTER TABLE post_comment ADD COLUMN thanked BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE post_comment SET thanked = helpful;

-- 帖子或评论命中风险词时提醒值班客服。只记是哪一条，不复制内容；comment_id 为空表示帖子本身
CREATE TABLE community_alert (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    post_id    BIGINT      NOT NULL,
    comment_id BIGINT,
    created_at DATETIME(6) NOT NULL,
    handled_at DATETIME(6),
    handled_by BIGINT,
    result     VARCHAR(16),
    CONSTRAINT fk_community_alert_post FOREIGN KEY (post_id) REFERENCES post (id) ON DELETE CASCADE,
    CONSTRAINT fk_community_alert_comment FOREIGN KEY (comment_id) REFERENCES post_comment (id) ON DELETE CASCADE
);
CREATE INDEX idx_community_alert_open ON community_alert (handled_at, post_id);
