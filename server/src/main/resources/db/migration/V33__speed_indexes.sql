-- 社区列表按发布时间倒序取最新的 20 条，有了它不用把所有帖子看一遍再排
CREATE INDEX idx_post_recent ON post (status, published_at);

-- “谁拉黑了我”。原来的主键只能从拉黑的一方查
CREATE INDEX idx_community_block_blocked ON community_block (blocked_id, user_id);

-- 未读通知数，登录后每次打开页面都要查
CREATE INDEX idx_notification_unread ON notification (user_id, read_at);

-- 等着审核的评论，运营后台的审核队列要用。评论绝大多数是已显示的，没有它每次都要看一遍所有评论
CREATE INDEX idx_post_comment_status ON post_comment (status, created_at);
