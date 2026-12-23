package com.soulatlys.plan;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.quiz.QuizReport;
import com.soulatlys.quiz.QuizService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 七天计划：从看得到的深度报告里领取，领了就一直能用。一个东京日期最多做一天，跳过不占日期；
 * 中间停多久都可以接着做，不算连续天数，也不说谁断了。写下的话只有本人能看到，提醒里不放。
 */
@Service
public class PlanService {

    public enum State { DONE, SKIPPED }

    public enum Feeling { EASIER, SAME, HARDER }

    static final int DAYS = 7;
    static final int MAX_NOTE = 300;
    /** 连续提醒这么多次没有回来，就不再提醒 */
    static final int MAX_NUDGES = 3;
    static final Set<Integer> HOURS = Set.of(8, 12, 20);
    static final Set<Integer> RETEST = Set.of(14, 30, 90);

    /** state 为 null 表示还没做 */
    public record Day(int day, String kind, String label, String text, State state, Feeling feeling, String note, String doneOn) {}

    /**
     * next 是接下来要做的一天，做完了是 null；ready 表示今天就能做，不能时看 opensOn。
     * open 表示这套测评还开着，可以再测一次。
     */
    public record Plan(long id, String slug, String title, String status, Integer next, boolean ready, String startOn, String opensOn, String finishOn,
                       Integer remindHour, boolean remindMail, String retestOn, boolean open, List<Day> days) {}

    /** 列表和首页用。label 是接下来这一天的内容 */
    public record Brief(long id, String slug, String title, String status, Integer next, String kind, boolean ready, int done, int skipped, String startOn, String finishOn) {}

    private record Row(long id, long userId, String quizSlug, String parts, String status, LocalDate startOn, LocalDate opensOn, LocalDate finishOn,
                       Integer remindHour, boolean remindMail, LocalDate retestOn) {}

    private record Mark(long planId, int dayNo, String state, String feeling, String note, LocalDate doneOn) {}

    private record Due(long id, long userId, boolean remindMail) {}

    private static final String FIELDS = """
            select id, user_id, quiz_slug, parts, status, start_on, opens_on, finish_on, remind_hour, remind_mail, retest_on from growth_plan\s""";

    private final JdbcClient db;
    private final Times times;
    private final ContentService content;
    private final QuizReport reports;
    private final QuizService quizzes;
    private final Membership membership;
    private final NotificationService notifications;

    public PlanService(JdbcClient db, Times times, ContentService content, QuizReport reports, QuizService quizzes, Membership membership,
                       NotificationService notifications) {
        this.db = db;
        this.times = times;
        this.content = content;
        this.reports = reports;
        this.quizzes = quizzes;
        this.membership = membership;
        this.notifications = notifications;
    }

    // ---------- 领取和查看 ----------

    /** 同一套测评有进行中的计划时，返回那一份，不另开一份 */
    @Transactional
    public Plan start(Viewer viewer, String slug, Long attempt, Lang lang) {
        long u = viewer.requireUser();
        membership.lock(u);
        // 看不到这份报告时在这里就会报错
        var seed = reports.seed(slug, attempt, viewer, lang);
        var going = db.sql(FIELDS + "where user_id = :u and quiz_slug = :s and status = 'ACTIVE' order by id desc limit 1")
                .param("u", u).param("s", slug).query(Row.class).optional();
        if (going.isEmpty()) {
            db.sql("""
                            insert into growth_plan (user_id, quiz_slug, attempt_id, parts, status, start_on, opens_on, created_at)
                            values (:u, :s, :a, :p, 'ACTIVE', :d, :d, :now)""")
                    .param("u", u).param("s", slug).param("a", seed.attemptId()).param("p", String.join(",", seed.parts()))
                    .param("d", times.today()).param("now", times.nowUtc()).update();
            going = db.sql(FIELDS + "where user_id = :u and quiz_slug = :s and status = 'ACTIVE' order by id desc limit 1")
                    .param("u", u).param("s", slug).query(Row.class).optional();
        }
        return plan(going.orElseThrow(), lang);
    }

    @Transactional(readOnly = true)
    public List<Brief> list(Viewer viewer, Lang lang) {
        long u = viewer.requireUser();
        var marks = db.sql("""
                        select d.plan_id, d.day_no, d.state, d.feeling, d.note, d.done_on from growth_plan_day d
                        join growth_plan p on p.id = d.plan_id where p.user_id = :u""")
                .param("u", u).query(Mark.class).list().stream().collect(Collectors.groupingBy(Mark::planId));
        return db.sql(FIELDS + "where user_id = :u order by status, id desc limit 100").param("u", u).query(Row.class).list().stream().map(r -> {
            var mine = marks.getOrDefault(r.id(), List.of());
            int done = (int) mine.stream().filter(m -> "DONE".equals(m.state())).count();
            Integer next = next(r, mine);
            return new Brief(r.id(), r.quizSlug(), title(r, lang), r.status(), next, next == null ? null : QuizReport.KINDS.get(next - 1), ready(r),
                    done, mine.size() - done, r.startOn().toString(), str(r.finishOn()));
        }).toList();
    }

    @Transactional(readOnly = true)
    public Plan get(Viewer viewer, long id, Lang lang) {
        return plan(row(viewer.requireUser(), id), lang);
    }

    // ---------- 做 ----------

    /** 做完或跳过一天。已经记过的可以改；还没到的一天不能提前做 */
    @Transactional
    public Plan mark(Viewer viewer, long id, int day, State state, Feeling feeling, String note, Lang lang) {
        long u = viewer.requireUser();
        membership.lock(u);
        var r = row(u, id);
        if (state == null) throw ApiException.badRequest("PLAN_STATE_REQUIRED", "请选择做了还是跳过");
        String words = note == null || note.isBlank() ? null : note.strip();
        if (words != null && words.length() > MAX_NOTE) throw ApiException.badRequest("NOTE_TOO_LONG", "最多写 " + MAX_NOTE + " 字");
        var marks = marks(id);
        var before = marks.stream().filter(m -> m.dayNo() == day).findFirst();
        String felt = state == State.DONE && feeling != null ? feeling.name() : null;
        if (before.isPresent()) {
            // 从跳过改成做了，按今天算；只改感受不动日期
            boolean late = state == State.DONE && !"DONE".equals(before.get().state());
            db.sql("update growth_plan_day set state = :s, feeling = :f, note = :n, done_on = :d where plan_id = :p and day_no = :no")
                    .param("s", state.name()).param("f", felt).param("n", words).param("d", late ? times.today() : before.get().doneOn())
                    .param("p", id).param("no", day).update();
        } else {
            Integer next = next(r, marks);
            if (next == null || next != day || !ready(r)) throw ApiException.conflict("PLAN_DAY_CLOSED", "这一天还没到");
            db.sql("insert into growth_plan_day (plan_id, day_no, state, feeling, note, done_on) values (:p, :no, :s, :f, :n, :d)")
                    .param("p", id).param("no", day).param("s", state.name()).param("f", felt).param("n", words).param("d", times.today()).update();
            boolean last = day == DAYS;
            db.sql("update growth_plan set opens_on = :o, status = :st, finish_on = :f, nudges = 0 where id = :p")
                    .param("o", state == State.DONE ? times.today().plusDays(1) : r.opensOn()).param("st", last ? "DONE" : "ACTIVE")
                    .param("f", last ? times.today() : null).param("p", id).update();
        }
        return plan(row(u, id), lang);
    }

    // ---------- 提醒 ----------

    /** hour 为 null 时关掉提醒 */
    @Transactional
    public Plan remind(Viewer viewer, long id, Integer hour, boolean mail, Lang lang) {
        long u = viewer.requireUser();
        var r = row(u, id);
        if (hour != null && !HOURS.contains(hour)) throw ApiException.badRequest("HOUR_INVALID", "请选择 8 点、12 点或 20 点");
        // 今天这个时间已经过了，就从明天开始
        LocalDate reminded = hour != null && tokyoHour() >= hour ? times.today() : null;
        db.sql("update growth_plan set remind_hour = :h, remind_mail = :m, reminded_on = coalesce(:d, reminded_on), nudges = 0 where id = :p")
                .param("h", hour).param("m", hour != null && mail).param("d", reminded).param("p", r.id()).update();
        return plan(row(u, id), lang);
    }

    /** 做完以后约一个再测一次的日子，days 为 null 时取消 */
    @Transactional
    public Plan retest(Viewer viewer, long id, Integer days, boolean mail, Lang lang) {
        long u = viewer.requireUser();
        var r = row(u, id);
        if (!"DONE".equals(r.status())) throw ApiException.conflict("PLAN_ACTIVE", "做完七天再约");
        if (days != null && !RETEST.contains(days)) throw ApiException.badRequest("DAYS_INVALID", "请选择 14、30 或 90 天");
        db.sql("update growth_plan set retest_on = :d, retest_sent = false, remind_mail = :m where id = :p")
                .param("d", days == null ? null : times.today().plusDays(days)).param("m", days != null && mail).param("p", id).update();
        return plan(row(u, id), lang);
    }

    @Transactional
    public void delete(Viewer viewer, long id) {
        db.sql("delete from growth_plan where id = :id and user_id = :u").param("id", id).param("u", viewer.requireUser()).update();
    }

    /** 到了约定的时间提醒一次。先占住再发，几个进程同时跑也只发一次 */
    @Scheduled(fixedDelay = 60_000, initialDelay = 50_000)
    @Transactional
    public int sendDue() {
        var today = times.today();
        int hour = tokyoHour(), sent = 0;
        for (Due d : db.sql("""
                        select id, user_id, remind_mail from growth_plan where status = 'ACTIVE' and remind_hour <= :h and opens_on <= :d
                          and nudges < :max and (reminded_on is null or reminded_on < :d)""")
                .param("h", hour).param("d", today).param("max", MAX_NUDGES).query(Due.class).list()) {
            int claimed = db.sql("""
                            update growth_plan set reminded_on = :d, nudges = nudges + 1
                            where id = :p and status = 'ACTIVE' and remind_hour is not null and (reminded_on is null or reminded_on < :d)""")
                    .param("d", today).param("p", d.id()).update();
            if (claimed != 1) continue;
            notifications.send(d.userId(), "PLAN_DAY", Map.of(), "/plan/" + d.id(), d.remindMail());
            sent++;
        }
        if (hour < 12) return sent;
        for (Due d : db.sql("select id, user_id, remind_mail from growth_plan where retest_sent = false and retest_on <= :d")
                .param("d", today).query(Due.class).list()) {
            if (db.sql("update growth_plan set retest_sent = true where id = :p and retest_sent = false and retest_on <= :d")
                    .param("p", d.id()).param("d", today).update() != 1) continue;
            notifications.send(d.userId(), "PLAN_RETEST", Map.of(), "/plan/" + d.id(), d.remindMail());
            sent++;
        }
        return sent;
    }

    // ---------- 内部 ----------

    private int tokyoHour() {
        LocalDateTime utc = times.nowUtc();
        return utc.atOffset(java.time.ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO).getHour();
    }

    private Row row(long u, long id) {
        return db.sql(FIELDS + "where id = :id and user_id = :u").param("id", id).param("u", u).query(Row.class).optional()
                .orElseThrow(() -> ApiException.notFound("PLAN_NOT_FOUND", "找不到这份计划"));
    }

    private List<Mark> marks(long id) {
        return db.sql("select plan_id, day_no, state, feeling, note, done_on from growth_plan_day where plan_id = :p order by day_no")
                .param("p", id).query(Mark.class).list();
    }

    private static Integer next(Row r, List<Mark> marks) {
        return "DONE".equals(r.status()) ? null : marks.size() + 1;
    }

    private boolean ready(Row r) {
        return "ACTIVE".equals(r.status()) && !r.opensOn().isAfter(times.today());
    }

    private String title(Row r, Lang lang) {
        return content.quiz(r.quizSlug(), lang).map(QuizDef::title).orElse("");
    }

    private static String str(Object value) {
        return value == null ? null : value.toString();
    }

    private Plan plan(Row r, Lang lang) {
        Map<Integer, Mark> marks = marks(r.id()).stream().collect(Collectors.toMap(Mark::dayNo, Function.identity()));
        var days = reports.days(r.quizSlug(), List.of(r.parts().split(",")), lang).stream().map(d -> {
            var m = marks.get(d.day());
            return m == null ? new Day(d.day(), d.kind(), d.label(), d.text(), null, null, null, null)
                    : new Day(d.day(), d.kind(), d.label(), d.text(), State.valueOf(m.state()), m.feeling() == null ? null : Feeling.valueOf(m.feeling()),
                            m.note(), m.doneOn().toString());
        }).toList();
        return new Plan(r.id(), r.quizSlug(), title(r, lang), r.status(), next(r, List.copyOf(marks.values())), ready(r), r.startOn().toString(),
                r.opensOn().toString(), str(r.finishOn()), r.remindHour(), r.remindMail(), str(r.retestOn()), quizzes.open(r.quizSlug(), lang), days);
    }
}
