package com.soulatlys.quiz;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Switches;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 在日适应报告的素材：登录用户逐次单独同意，只用来算整体的平均值，不列出个人，也不导出逐题答案。
 * 游客没有账号，之后没法找到自己的记录来撤回，所以不收。报告什么时候写、怎么写由人决定，这里只给运营看汇总。
 */
@Service
public class QuizStudy {

    /** 和在日本生活有关的五套测评，其他测评不问 */
    static final Set<String> SLUGS = Set.of("japan-rhythm", "culture-fit", "language-load", "belonging", "cross-culture");

    /** 一套测评一种语言满多少人才显示平均值。先定 30，正式发布报告前请统计专业人士确认 */
    static final int MIN_PEOPLE = 30;

    public record Agreement(boolean agree) {}

    /** 现在同意着的一次。版本旧了、题目打不开的也列出来，不然没有地方撤回 */
    public record Agreed(long attemptId, String title, String takenAt, String agreedAt) {}

    /** average 维度测评是 1–5 的平均分，情境测评是这种做法平均占几成（0–100） */
    public record Average(String label, double average) {}

    /** averages 人数不够时为空 */
    public record Group(String lang, int people, List<Average> averages) {}

    public record Item(String slug, String title, String version, String kind, List<Group> groups) {}

    public record Summary(int minPeople, List<Item> items) {}

    private record Row(long userId, String slug, String lang, String counts) {}

    private final JdbcClient db;
    private final Times times;
    private final ContentService content;
    private final QuizAttemptRepository attempts;
    private final Switches switches;

    public QuizStudy(JdbcClient db, Times times, ContentService content, QuizAttemptRepository attempts, Switches switches) {
        this.switches = switches;
        this.db = db;
        this.times = times;
        this.content = content;
        this.attempts = attempts;
    }

    /** 结果页要不要问：不在范围里的测评和游客结果为 null，其他是现在有没有同意 */
    static Boolean state(QuizAttempt a) {
        return a.getUserId() == null || !SLUGS.contains(a.getQuizSlug()) ? null : a.getStudyAt() != null;
    }

    /** 本人同意着的全部，给隐私中心用。功能关着时也照样列 */
    @Transactional(readOnly = true)
    public List<Agreed> mine(Viewer viewer, Lang lang) {
        return db.sql("select id, quiz_slug, created_at, study_at from quiz_attempt where user_id = :u and study_at is not null order by study_at desc, id desc")
                .param("u", viewer.requireUser())
                .query((rs, i) -> new Agreed(rs.getLong(1), content.quiz(rs.getString(2), lang).map(QuizDef::title).orElse(rs.getString(2)),
                        Times.iso(rs.getObject(3, LocalDateTime.class)), Times.iso(rs.getObject(4, LocalDateTime.class)))).list();
    }

    /** 同意或撤回，只管这一次作答。重复提交结果相同。功能关着时不能新同意，撤回一直可以 */
    @Transactional
    public Agreement agree(long attemptId, Viewer viewer, boolean agree, Lang lang) {
        long userId = viewer.requireUser();
        if (agree) switches.requireStudy();
        QuizAttempt a = attempts.findLockedById(attemptId)
                .filter(x -> x.getUserId() != null && x.getUserId() == userId && (!agree || SLUGS.contains(x.getQuizSlug())))
                .orElseThrow(() -> ApiException.notFound("ATTEMPT_NOT_FOUND", "找不到这次测评"));
        LocalDateTime now = times.nowUtc();
        if (agree && a.getStudyAt() == null) a.study(now, lang.tag());
        if (!agree) a.study(null, null);
        return new Agreement(agree);
    }

    /** 同一个人同一套测评做过几次，只算最近一次同意的；题目换过版本的不混在一起算 */
    @Transactional(readOnly = true)
    public Summary summary(Lang lang) {
        switches.requireStudy();
        return summary(lang, MIN_PEOPLE);
    }

    Summary summary(Lang lang, int minPeople) {
        List<Item> items = new ArrayList<>();
        for (QuizDef q : content.quizzes(lang)) {
            if (!SLUGS.contains(q.slug())) continue;
            var seen = new HashSet<Long>();
            Map<String, List<Row>> byLang = new HashMap<>();
            for (Row r : db.sql("""
                    select user_id, quiz_slug, study_lang, counts from quiz_attempt
                    where quiz_slug = :s and quiz_version = :v and study_at is not null and user_id is not null
                    order by created_at desc, id desc""").param("s", q.slug()).param("v", q.version())
                    .query((rs, n) -> new Row(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4))).list()) {
                if (seen.add(r.userId())) byLang.computeIfAbsent(r.lang(), k -> new ArrayList<>()).add(r);
            }
            List<Group> groups = new ArrayList<>();
            for (Lang l : Lang.values()) {
                var rows = byLang.getOrDefault(l.tag(), List.of());
                groups.add(new Group(l.tag(), rows.size(), rows.size() < minPeople ? List.of() : averages(q, rows)));
            }
            items.add(new Item(q.slug(), q.title(), q.version(), QuizService.kind(q), groups));
        }
        return new Summary(minPeople, items);
    }

    private static List<Average> averages(QuizDef q, List<Row> rows) {
        Map<String, Double> sums = new HashMap<>();
        for (Row r : rows) {
            var counts = QuizService.decode(r.counts());
            for (var b : q.behaviors()) {
                double value = q.scaled() ? (double) counts.getOrDefault(b.key(), 0) / q.items(b.key())
                        : 100.0 * counts.getOrDefault(b.key(), 0) / q.questions().size();
                sums.merge(b.key(), value, Double::sum);
            }
        }
        return q.behaviors().stream().map(b -> new Average(b.label(), Math.round(sums.get(b.key()) / rows.size() * 10) / 10.0)).toList();
    }
}
