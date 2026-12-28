package com.soulatlys.recap;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.practice.PracticeController;
import com.soulatlys.tarot.SpreadService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.stream.IntStream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 周回顾和月回顾：把本人最近 7 天或 30 天的记录数一遍。每次打开时现算，不另外保存。
 * 只读日期、等级和次数，不读备注、心事正文和问题。只把数字放在一起，不推断原因，也不评价变好或变差。
 */
@RestController
@RequestMapping("/api/recap")
public class RecapController {

    /** mood 为空是没有记录；practice 是这一天做了七天计划里的练习 */
    public record Day(String date, Integer mood, boolean practice) {}

    public record Done(String slug, String title, String at) {}

    /** 接下来可以做什么：PLAN 接着做计划，MOOD 记一下今天，PORTRAIT 看看画像。只看有没有记录，不看心情高低 */
    public enum Next { PLAN, MOOD, PORTRAIT }

    /**
     * notes 是写下的心事（含五问整理）；asked 是新问的事，answered 是回来说过后来怎样的次数。
     * practised、skipped 是计划里做完和跳过的天数；exercises 是自助练习各做了几次、几次觉得好一点。
     */
    public record Recap(List<Day> days, int recorded, int practised, int skipped, int notes, int asked, int answered,
                        List<Done> quizzes, List<PracticeController.Tally> exercises, SpreadService.Archive cards, Next next) {}

    private final JdbcClient db;
    private final Times times;
    private final ContentService content;
    private final SpreadService spreads;

    public RecapController(JdbcClient db, Times times, ContentService content, SpreadService spreads) {
        this.db = db;
        this.times = times;
        this.content = content;
        this.spreads = spreads;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Recap recap(Viewer viewer, @RequestParam(defaultValue = "7") int days, Lang lang) {
        long u = viewer.requireUser();
        if (days != 7 && days != 30) throw ApiException.badRequest("DAYS_INVALID", "请选择 7 天或 30 天");
        LocalDate today = times.today(), from = today.minusDays(days - 1L);
        var since = Times.tokyoStartUtc(from);

        var moods = new HashMap<LocalDate, Integer>();
        db.sql("select mood_date, mood from mood_day where user_id = :u and mood is not null and mood_date between :a and :b").param("u", u).param("a", from).param("b", today)
                .query((rs, i) -> moods.put(rs.getObject(1, LocalDate.class), rs.getInt(2))).list();
        var practised = new HashSet<LocalDate>();
        int[] marks = new int[2];
        db.sql("select d.done_on, d.state from growth_plan_day d join growth_plan p on p.id = d.plan_id where p.user_id = :u and d.done_on between :a and :b")
                .param("u", u).param("a", from).param("b", today).query((rs, i) -> {
                    boolean done = "DONE".equals(rs.getString(2));
                    if (done) practised.add(rs.getObject(1, LocalDate.class));
                    return marks[done ? 0 : 1]++;
                }).list();
        var quizzes = db.sql("select quiz_slug, created_at from quiz_attempt where user_id = :u and created_at >= :s order by created_at desc, id desc")
                .param("u", u).param("s", since)
                .query((rs, i) -> new Done(rs.getString(1), content.quiz(rs.getString(1), lang).map(q -> q.title()).orElse(null),
                        Times.iso(rs.getObject(2, LocalDateTime.class)))).list().stream().filter(q -> q.title() != null).toList();
        boolean planning = db.sql("select count(*) from growth_plan where user_id = :u and status = 'ACTIVE'").param("u", u).query(Integer.class).single() > 0;

        return new Recap(
                IntStream.range(0, days).mapToObj(from::plusDays).map(d -> new Day(d.toString(), moods.get(d), practised.contains(d))).toList(),
                moods.size(), marks[0], marks[1],
                count("select count(*) from journal_entry where user_id = :u and created_at >= :s", u, since),
                count("select count(*) from matter where user_id = :u and created_at >= :s", u, since),
                count("select count(*) from matter_answer a join matter m on m.id = a.matter_id where m.user_id = :u and a.created_at >= :s", u, since),
                quizzes, PracticeController.tally(db, u, since), spreads.archive(viewer, days, lang),
                planning ? Next.PLAN : moods.containsKey(today) ? Next.PORTRAIT : Next.MOOD);
    }

    private int count(String sql, long user, LocalDateTime since) {
        return db.sql(sql).param("u", user).param("s", since).query(Integer.class).single();
    }
}
