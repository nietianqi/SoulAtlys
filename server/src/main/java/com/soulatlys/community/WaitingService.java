package com.soulatlys.community;

import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.DutyDesk;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 等着回应的内容：求助帖，和作者愿意收回应的树洞，还没有他人有效回应的。
 * 等满 12 小时还没人回应时提醒值班客服一次，由人去看，不自动回复。
 */
@Service
public class WaitingService {

    /** 等满这么多小时还没人回应，就提醒值班的人 */
    static final int NUDGE_HOURS = 12;

    /** 发出超过这么多天的不再提醒，也排到“等你回应”的最后 */
    static final int FRESH_DAYS = 14;

    /** 只在东京时间 9 点到 21 点之间提醒，夜里满 12 小时的等到早上 */
    static final int NUDGE_FROM = 9;
    static final int NUDGE_UNTIL = 21;

    /** 接在 “from post p where …” 后面 */
    static final String WAITING = " and (p.kind = 'HELP' or (p.kind = 'HOLE' and p.reply_mode = 'REPLIES'))"
            + " and not exists (select 1 from post_comment c where c.post_id = p.id and c.status = 'VISIBLE' and c.author_id <> p.author_id)";

    /** 等得最久的在前；太久以前的放最后，免得旧帖一直占着最前面。需要参数 fresh */
    static final String LONGEST_FIRST =
            " case when p.published_at > :fresh then p.published_at end, p.published_at desc, p.id";

    static final String STALE_LAST = " case when p.published_at > :fresh then 0 else 1 end,";

    public record Waiting(long id, String kind, String want, String lang, String title, String excerpt, String publishedAt, long hours) {}

    private final JdbcClient db;
    private final Times times;
    private final DutyDesk desk;
    private final TransactionTemplate tx;
    private final boolean enabled;

    public WaitingService(JdbcClient db, Times times, DutyDesk desk, TransactionTemplate tx, AppProperties props,
                          @Value("${app.jobs:true}") boolean jobs) {
        this.db = db;
        this.times = times;
        this.desk = desk;
        this.tx = tx;
        // 测试里关掉定时执行，由测试直接调用 remind() 并控制时间
        this.enabled = jobs && props.stage() >= 3;
    }

    LocalDateTime fresh() {
        return times.nowUtc().minusDays(FRESH_DAYS);
    }

    /** 给运营看的列表，含深夜树洞；到期的树洞不列 */
    @Transactional(readOnly = true)
    public List<Waiting> list(String lang) {
        var now = times.nowUtc();
        Map<String, Object> params = new HashMap<>(Map.of("cutoff", now.minusHours(CommunityService.DAY_HOURS), "fresh", fresh()));
        String only = "";
        if (lang != null && Lang.fromTag(lang).isPresent()) {
            only = " and p.lang = :lang";
            params.put("lang", lang);
        }
        return db.sql("""
                        select p.id, p.kind, p.want, p.lang, p.title, p.body, p.published_at from post p
                        where p.status = 'PUBLISHED' and (p.visibility <> 'DAY' or p.published_at > :cutoff)""" + WAITING + only
                        + " order by" + STALE_LAST + LONGEST_FIRST + " limit 50")
                .params(params).query((rs, i) -> {
                    var at = rs.getObject("published_at", LocalDateTime.class);
                    return new Waiting(rs.getLong("id"), rs.getString("kind"), rs.getString("want"), rs.getString("lang"), rs.getString("title"),
                            CommunityService.excerpt(rs.getString("body"), 60), Times.iso(at), Duration.between(at, now).toHours());
                }).list();
    }

    @Scheduled(fixedDelay = 300_000, initialDelay = 50_000)
    void scheduled() {
        if (enabled) remind();
    }

    /** 每条只提醒一次，一次提醒合并当时所有等满时间的。用带条件的更新认领，多个实例同时运行时不会重复提醒 */
    public int remind() {
        var now = times.nowUtc();
        int hour = now.atOffset(ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO).getHour();
        if (hour < NUDGE_FROM || hour >= NUDGE_UNTIL) return 0;
        Integer count = tx.execute(s -> {
            var due = db.sql("""
                            select p.id from post p where p.status = 'PUBLISHED' and p.nudged_at is null
                            and p.published_at <= :due and p.published_at > :fresh
                            and (p.visibility <> 'DAY' or p.published_at > :cutoff)""" + WAITING + " order by p.id")
                    .param("due", now.minusHours(NUDGE_HOURS)).param("fresh", fresh())
                    .param("cutoff", now.minusHours(CommunityService.DAY_HOURS)).query(Long.class).list();
            int n = 0;
            for (long id : due) {
                n += db.sql("update post set nudged_at = :t where id = :id and nudged_at is null").param("t", now).param("id", id).update();
            }
            if (n > 0) desk.call("OPS_NO_REPLY", Map.of("n", String.valueOf(n)), "社区有 " + n + " 条等了 " + NUDGE_HOURS + " 小时没人回应");
            return n;
        });
        return count == null ? 0 : count;
    }
}
