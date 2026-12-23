-- 七天计划：从深度报告里领取，之后不受报告的观看期限影响。
CREATE TABLE growth_plan (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    quiz_slug   VARCHAR(40)  NOT NULL,
    attempt_id  BIGINT       NOT NULL,
    -- 计划用到的一两项，如 "PURSUE,WAIT"；维度测评带档位，如 "E.HIGH,N.LOW"。文字按这个从内容里取
    parts       VARCHAR(120) NOT NULL,
    -- ACTIVE 进行中，DONE 七天都过完了
    status      VARCHAR(10)  NOT NULL,
    start_on    DATE         NOT NULL,
    -- 下一天从哪个东京日期起可以做
    opens_on    DATE         NOT NULL,
    finish_on   DATE,
    -- 提醒时间（东京时间的整点），空的就是不提醒。nudges 是连续提醒了几次没有回来，到 3 次就不再打扰
    remind_hour INT,
    remind_mail BOOLEAN      NOT NULL DEFAULT FALSE,
    reminded_on DATE,
    nudges      INT          NOT NULL DEFAULT 0,
    -- 约好哪天再测一次
    retest_on   DATE,
    retest_sent BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  DATETIME(6)  NOT NULL,
    CONSTRAINT fk_growth_plan_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_growth_plan_user ON growth_plan (user_id, status);
CREATE INDEX idx_growth_plan_remind ON growth_plan (status, remind_hour);
CREATE INDEX idx_growth_plan_retest ON growth_plan (retest_on, retest_sent);

CREATE TABLE growth_plan_day (
    plan_id  BIGINT      NOT NULL,
    day_no   INT         NOT NULL,
    -- DONE 做了，SKIPPED 跳过
    state    VARCHAR(10) NOT NULL,
    -- 做完的感受：EASIER 轻松一点，SAME 差不多，HARDER 有点难
    feeling  VARCHAR(10),
    note     VARCHAR(300),
    done_on  DATE        NOT NULL,
    PRIMARY KEY (plan_id, day_no),
    CONSTRAINT fk_growth_plan_day FOREIGN KEY (plan_id) REFERENCES growth_plan (id) ON DELETE CASCADE
);
