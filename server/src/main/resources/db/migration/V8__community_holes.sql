-- 社区 V4.6（PRD F07）：树洞、四种共鸣、回应标记“有帮助”。
-- kind 新增 HOLE 树洞。mood 心情；reply_mode 树洞的回应方式（REACTIONS 只收共鸣、REPLIES 也收回应）；
-- anon_name 匿名显示时的匿名名（头像编号-数字，每帖随机），为空表示用社区昵称；
-- visibility PUBLIC 公开、DAY 公开 24 小时后只有作者可见；late_night 东京时间 22 点至 5 点发布；
-- hide_counts 作者隐藏共鸣数字。
ALTER TABLE post ADD COLUMN mood VARCHAR(10);
ALTER TABLE post ADD COLUMN reply_mode VARCHAR(10);
ALTER TABLE post ADD COLUMN anon_name VARCHAR(20);
ALTER TABLE post ADD COLUMN visibility VARCHAR(8) NOT NULL DEFAULT 'PUBLIC';
ALTER TABLE post ADD COLUMN late_night BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE post ADD COLUMN hide_counts BOOLEAN NOT NULL DEFAULT FALSE;

-- 作者把回应标记为“有帮助”
ALTER TABLE post_comment ADD COLUMN helpful BOOLEAN NOT NULL DEFAULT FALSE;

-- 共鸣：每人每帖一种，可改选或撤回。不计入有效回应，不参与排序
CREATE TABLE post_reaction (
    post_id    BIGINT      NOT NULL,
    user_id    BIGINT      NOT NULL,
    kind       VARCHAR(10) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (post_id, user_id),
    CONSTRAINT fk_post_reaction_post FOREIGN KEY (post_id) REFERENCES post (id) ON DELETE CASCADE,
    CONSTRAINT fk_post_reaction_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_post_reaction_user ON post_reaction (user_id);
