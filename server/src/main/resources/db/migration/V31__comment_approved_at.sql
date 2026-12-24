-- 先审后发的回应，对方是在放行之后才看到的，算“多久有人回应”要用放行的时间。没有经过审核的为空，按写下的时间算
-- 审核记录按对象查。没有它，下面给老回应补时间时每条回应都要把整张记录表看一遍，回应多了会跑几分钟
CREATE INDEX idx_moderation_log_target ON moderation_log (target_type, target_id, action, created_at);

ALTER TABLE post_comment ADD COLUMN approved_at DATETIME(6);
UPDATE post_comment SET approved_at = (
    SELECT MAX(l.created_at) FROM moderation_log l
    WHERE l.target_type = 'COMMENT' AND l.target_id = post_comment.id AND l.action = 'APPROVE');

-- 第一条回应后来被删除、下架或拉黑的，以前还留着它的时间，改成现在仍有效的最早一条
UPDATE post SET answered_at = (
    SELECT MIN(COALESCE(c.approved_at, c.created_at)) FROM post_comment c
    WHERE c.post_id = post.id AND c.status = 'VISIBLE' AND c.author_id <> post.author_id AND c.effective = TRUE
      AND NOT EXISTS (SELECT 1 FROM community_block b WHERE (b.user_id = post.author_id AND b.blocked_id = c.author_id)
                                                         OR (b.user_id = c.author_id AND b.blocked_id = post.author_id)))
WHERE answered_at IS NOT NULL;
