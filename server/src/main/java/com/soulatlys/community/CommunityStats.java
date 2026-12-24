package com.soulatlys.community;

import com.soulatlys.common.Times;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 社区的运营指标：看求助的人有没有被接住，不看谁发得多。只给数字，不列是谁。
 * 分母还没有意义的比例由前端显示成“还没有数据”，所以这里分子分母分开给。
 */
@Service
public class CommunityStats {

    static final int DAYS = 28;

    /**
     * asked：这段时间发出、希望有人回应的帖子；matured 是其中发出满 24 小时的，within24h 是满 24 小时里按时收到有效回应的。
     * answered 收到过有效回应的，medianMinutes 是等第一条有效回应的中位数；helped 是其中作者确认得到帮助，或标记过有帮助的。
     * posters：发帖满 7 天的人，returned 是其中第 2 到第 7 天又来发帖、回应或共鸣的。
     * danger：有人担心安全的举报，queued 是其中进了危机提醒的。waiting：各语言现在还没有有效回应的帖子。
     * reactions、replies、helpful：共鸣、有效回应、作者觉得有帮助，三项分开数。
     */
    public record Stats(int days, int asked, int matured, int within24h, int answered, Long medianMinutes, int helped, int posters,
                        int returned, int danger, int queued, int openAlerts, Map<String, Integer> waiting, int reactions, int replies,
                        int helpful) {}

    private record Ask(LocalDateTime publishedAt, LocalDateTime answeredAt, boolean helped) {}

    private record Act(long userId, LocalDateTime at) {}

    private final JdbcClient db;
    private final Times times;

    public CommunityStats(JdbcClient db, Times times) {
        this.db = db;
        this.times = times;
    }

    @Transactional(readOnly = true)
    public Stats stats() {
        var now = times.nowUtc();
        var from = now.minusDays(DAYS);
        var asks = db.sql("""
                        select p.published_at, p.answered_at, (p.care = 'HELPED' or exists (select 1 from post_comment c where c.post_id = p.id
                        and c.status = 'VISIBLE' and c.helpful = true)) as helped
                        from post p where p.status = 'PUBLISHED' and p.published_at >= :from""" + PostRules.ASKS)
                .param("from", from).query(Ask.class).list();
        var matured = asks.stream().filter(a -> !a.publishedAt().isAfter(now.minusHours(24))).toList();
        var answered = asks.stream().filter(a -> a.answeredAt() != null).toList();
        var waits = answered.stream().map(a -> Math.max(0, Duration.between(a.publishedAt(), a.answeredAt()).toMinutes())).sorted().toList();

        // 发帖满 7 天的人，从这段时间里的第一帖算起
        Map<Long, LocalDateTime> first = new HashMap<>();
        for (var a : acts("select author_id as user_id, published_at as at from post where published_at >= :from", from)) {
            if (!a.at().isAfter(now.minusDays(7))) first.merge(a.userId(), a.at(), (x, y) -> x.isBefore(y) ? x : y);
        }
        var later = new ArrayList<Act>();
        later.addAll(acts("select author_id as user_id, created_at as at from post where created_at >= :from", from));
        later.addAll(acts("select author_id as user_id, created_at as at from post_comment where created_at >= :from", from));
        later.addAll(acts("select user_id, created_at as at from post_reaction where created_at >= :from", from));
        long returned = later.stream().filter(a -> first.containsKey(a.userId()))
                .filter(a -> a.at().isAfter(first.get(a.userId()).plusDays(1)) && !a.at().isAfter(first.get(a.userId()).plusDays(7)))
                .map(Act::userId).distinct().count();

        Map<String, Integer> waiting = new LinkedHashMap<>();
        db.sql("select p.lang, count(*) from post p where" + PostRules.PUBLIC + PostRules.UNANSWERED + " group by p.lang order by p.lang")
                .param("cutoff", now.minusHours(CommunityService.DAY_HOURS)).query((rs, i) -> waiting.put(rs.getString(1), rs.getInt(2))).list();

        return new Stats(DAYS, asks.size(), matured.size(),
                (int) matured.stream().filter(a -> a.answeredAt() != null && !a.answeredAt().isAfter(a.publishedAt().plusHours(24))).count(),
                answered.size(), median(waits), (int) answered.stream().filter(Ask::helped).count(), first.size(), (int) returned,
                count("select count(*) from community_report where reason = 'DANGER' and created_at >= :from", from),
                count("""
                        select count(*) from community_report r where r.reason = 'DANGER' and r.created_at >= :from and exists (
                        select 1 from community_alert a where a.source = 'REPORT' and ((r.target_type = 'COMMENT' and a.comment_id = r.target_id)
                        or (r.target_type = 'POST' and a.comment_id is null and a.post_id = r.target_id)))""", from),
                db.sql("select count(distinct post_id) from community_alert where handled_at is null").query(Integer.class).single(), waiting,
                count("select count(*) from post_reaction where created_at >= :from", from),
                count("select count(*) from post p join post_comment c on c.post_id = p.id where c.created_at >= :from and" + PostRules.EFFECTIVE, from),
                count("select count(*) from post_comment where helpful = true and status = 'VISIBLE' and created_at >= :from", from));
    }

    private static Long median(List<Long> sorted) {
        if (sorted.isEmpty()) return null;
        int n = sorted.size();
        return n % 2 == 1 ? sorted.get(n / 2) : (sorted.get(n / 2 - 1) + sorted.get(n / 2)) / 2;
    }

    private List<Act> acts(String sql, LocalDateTime from) {
        return db.sql(sql).param("from", from).query(Act.class).list();
    }

    private int count(String sql, LocalDateTime from) {
        return db.sql(sql).param("from", from).query(Integer.class).single();
    }
}
