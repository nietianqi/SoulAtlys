-- 每个牌阵最近抽到哪一天为止。抽牌记录可以随时删除，所以“一个周期只抽一副”不能靠抽牌记录判断。
-- 这里只有牌阵和日期，没有牌和问题；周期结束后由定时任务删除。
CREATE TABLE spread_use (
    user_id    BIGINT      NOT NULL,
    spread     VARCHAR(10) NOT NULL,
    -- 周期的最后一天（东京日期），过了这天可以再抽
    until_date DATE        NOT NULL,
    CONSTRAINT pk_spread_use PRIMARY KEY (user_id, spread),
    CONSTRAINT fk_spread_use_user FOREIGN KEY (user_id) REFERENCES app_user (id)
);

-- 升级前抽过的照样算。已经过了周期的，定时任务会清掉
INSERT INTO spread_use (user_id, spread, until_date)
SELECT user_id, spread, MAX(CASE spread
    WHEN 'WEEK' THEN start_date + INTERVAL '6' DAY
    WHEN 'YEAR' THEN start_date + INTERVAL '12' MONTH - INTERVAL '1' DAY
    ELSE start_date END)
FROM spread_draw GROUP BY user_id, spread;
