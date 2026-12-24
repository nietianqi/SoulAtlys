-- 社区 V5.2：有效回应和求助状态、危险举报进优先队列、每日话题、后续更新、今日心情、暖心陪伴者。

-- 作者的意愿：OPEN 没有选过，MORE 仍想听听，HELPED 已得到帮助，PAUSED 暂停回应。有没有收到有效回应看 answered_at，不存在这里
ALTER TABLE post ADD COLUMN care VARCHAR(8) NOT NULL DEFAULT 'OPEN';
ALTER TABLE post ADD COLUMN care_at DATETIME(6);
-- 回答每日话题的帖子记下是哪一题，其他帖子为空
ALTER TABLE post ADD COLUMN topic VARCHAR(16);
CREATE INDEX idx_post_topic ON post (topic, published_at);

-- effective 这条回应有没有实际内容（只有表情、符号或一两个字的不算），发出时算好；以前的都按有内容算
ALTER TABLE post_comment ADD COLUMN effective BOOLEAN NOT NULL DEFAULT TRUE;
-- follow_up 作者写的“后来怎么样了”
ALTER TABLE post_comment ADD COLUMN follow_up BOOLEAN NOT NULL DEFAULT FALSE;

-- 作者和唯一回应者之间已经拉黑的帖子，重新等第一条回应
UPDATE post SET answered_at = NULL, nudged_at = NULL WHERE answered_at IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM post_comment c WHERE c.post_id = post.id AND c.status = 'VISIBLE' AND c.author_id <> post.author_id
      AND NOT EXISTS (SELECT 1 FROM community_block b WHERE (b.user_id = post.author_id AND b.blocked_id = c.author_id)
                                                          OR (b.user_id = c.author_id AND b.blocked_id = post.author_id)));

-- 危机提醒从哪里来：WORDS 命中风险词，REPORT 有人担心 TA 的安全
ALTER TABLE community_alert ADD COLUMN source VARCHAR(8) NOT NULL DEFAULT 'WORDS';
-- 升级前就提交、还没处理的“可能有危险”举报，补进危机提醒
INSERT INTO community_alert (post_id, comment_id, created_at, source)
SELECT p.id, NULL, r.created_at, 'REPORT' FROM community_report r JOIN post p ON p.id = r.target_id
WHERE r.status = 'OPEN' AND r.reason = 'DANGER' AND r.target_type = 'POST';
INSERT INTO community_alert (post_id, comment_id, created_at, source)
SELECT c.post_id, c.id, r.created_at, 'REPORT' FROM community_report r JOIN post_comment c ON c.id = r.target_id
WHERE r.status = 'OPEN' AND r.reason = 'DANGER' AND r.target_type = 'COMMENT';

-- 今日心情：平静、开心这类说法，和原来的五档状态分开记，各自可以为空
ALTER TABLE mood_day MODIFY COLUMN mood SMALLINT NULL;
ALTER TABLE mood_day ADD COLUMN feeling VARCHAR(8);

-- 暖心陪伴者。status：PENDING 待审，ACTIVE 可以领取，RETURNED 退回，STOPPED 停用；available 本人说现在有空
CREATE TABLE companion (
    user_id     BIGINT       NOT NULL PRIMARY KEY,
    status      VARCHAR(10)  NOT NULL,
    langs       VARCHAR(40)  NOT NULL,
    topics      VARCHAR(400) NOT NULL,
    intro       VARCHAR(500) NOT NULL,
    available   BOOLEAN      NOT NULL,
    trained_at  DATETIME(6)  NOT NULL,
    applied_at  DATETIME(6)  NOT NULL,
    reason      VARCHAR(16),
    reviewed_by BIGINT,
    reviewed_at DATETIME(6),
    called_at   DATETIME(6),
    CONSTRAINT fk_companion_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_companion_status ON companion (status, applied_at);

-- 陪伴者领取了哪条帖子。一条帖子同时只有一人领取，到时间没有回应就放回去；回应之后删除
CREATE TABLE post_claim (
    post_id    BIGINT      NOT NULL PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    claimed_at DATETIME(6) NOT NULL,
    until_at   DATETIME(6) NOT NULL,
    CONSTRAINT fk_post_claim_post FOREIGN KEY (post_id) REFERENCES post (id) ON DELETE CASCADE,
    CONSTRAINT fk_post_claim_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_post_claim_user ON post_claim (user_id);
