package com.soulatlys.privacy;

import com.soulatlys.common.Times;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 到期自动删除验证码记录和游客记录。期限写在隐私政策「保存多久」里（web/src/i18n/legal/），改这里要同步改那里。
 * 其他有期限的数据由各自的服务清理：密码输错次数在 PasswordService，会谈消息在 SessionClock，牌阵周期在 SpreadService。
 */
@Service
public class RetentionService {

    /** 验证码 10 分钟失效，限制发送次数只看最近 1 小时，过一天就没有用了 */
    static final int CODE_DAYS = 1;
    /** 游客的占卜最多用到第二天，测评用到同一个标签页里登录为止；测评做题页的说明（web/src/i18n/care.ts）也写了这个期限 */
    static final int GUEST_DAYS = 30;

    private final JdbcClient db;
    private final Times times;

    public RetentionService(JdbcClient db, Times times) {
        this.db = db;
        this.times = times;
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 90_000)
    @Transactional
    public void purgeCodes() {
        db.sql("delete from login_code where created_at < :t").param("t", times.nowUtc().minusDays(CODE_DAYS)).update();
    }

    /** 只删游客的：占卜按 c: 开头的设备编号认，测评按没有账号认。登录时已经存进账号的不受影响 */
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 100_000)
    @Transactional
    public void purgeGuests() {
        db.sql("delete from daily_usage where subject_key like 'c:%' and tokyo_date < :d")
                .param("d", times.today().minusDays(GUEST_DAYS)).update();
        db.sql("delete from quiz_attempt where user_id is null and created_at < :t")
                .param("t", times.nowUtc().minusDays(GUEST_DAYS)).update();
    }
}
