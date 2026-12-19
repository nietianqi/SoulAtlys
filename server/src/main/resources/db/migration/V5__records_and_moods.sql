-- PRD F03：记录分为事实、感受、下一步；写了下一步才进入待回顾。情绪日历每人每个东京日期一条。
-- 原来的正文并入“感受”；原来写在记录上的心情移到情绪日历（同一东京日期取最后一条）。

ALTER TABLE journal_entry ADD COLUMN title VARCHAR(60);
ALTER TABLE journal_entry ADD COLUMN topic VARCHAR(16);
ALTER TABLE journal_entry ADD COLUMN fact VARCHAR(2000);
ALTER TABLE journal_entry ADD COLUMN feeling VARCHAR(2000);
ALTER TABLE journal_entry ADD COLUMN next_step VARCHAR(500);
-- 当前这一步是否已经“试过了”；写了新的下一步会重置
ALTER TABLE journal_entry ADD COLUMN step_tried BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE journal_entry ADD COLUMN step_at DATETIME(6);
ALTER TABLE journal_entry ADD COLUMN status VARCHAR(8) NOT NULL DEFAULT 'OPEN';
-- 每次修改加一，两台设备同时修改时用来发现冲突
ALTER TABLE journal_entry ADD COLUMN rev INT NOT NULL DEFAULT 0;
-- 同一次保存重试时带同一个编号，不会产生两条记录
ALTER TABLE journal_entry ADD COLUMN client_key VARCHAR(40);
-- 定时回顾提醒：到点发站内通知，可另发邮件；发出或取消后清空
ALTER TABLE journal_entry ADD COLUMN remind_at DATETIME(6);
ALTER TABLE journal_entry ADD COLUMN remind_mail BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE journal_entry ADD COLUMN updated_at DATETIME(6);

UPDATE journal_entry SET feeling = body, updated_at = created_at;

CREATE TABLE mood_day (
    user_id    BIGINT      NOT NULL,
    mood_date  DATE        NOT NULL,
    mood       SMALLINT    NOT NULL,
    note       VARCHAR(200),
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (user_id, mood_date),
    CONSTRAINT fk_mood_day_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);

INSERT INTO mood_day (user_id, mood_date, mood, updated_at)
SELECT e.user_id, CAST(TIMESTAMPADD(HOUR, 9, e.created_at) AS DATE), e.mood, e.created_at
FROM journal_entry e
WHERE e.id IN (SELECT MAX(x.id) FROM journal_entry x WHERE x.mood IS NOT NULL
               GROUP BY x.user_id, CAST(TIMESTAMPADD(HOUR, 9, x.created_at) AS DATE));

ALTER TABLE journal_entry DROP COLUMN body;
ALTER TABLE journal_entry DROP COLUMN mood;

CREATE UNIQUE INDEX uk_journal_entry_client ON journal_entry (user_id, client_key);
CREATE INDEX idx_journal_entry_remind ON journal_entry (remind_at);

-- 行动时间线：写下一步、三种回顾结果、结束和重新打开。删除记录时一起删除。
CREATE TABLE journal_event (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    entry_id   BIGINT       NOT NULL,
    user_id    BIGINT       NOT NULL,
    kind       VARCHAR(10)  NOT NULL,
    step       VARCHAR(500),
    note       VARCHAR(500),
    created_at DATETIME(6)  NOT NULL,
    CONSTRAINT fk_journal_event_entry FOREIGN KEY (entry_id) REFERENCES journal_entry (id) ON DELETE CASCADE,
    CONSTRAINT fk_journal_event_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_journal_event_user ON journal_event (user_id, created_at);
CREATE INDEX idx_journal_event_entry ON journal_event (entry_id, created_at);
