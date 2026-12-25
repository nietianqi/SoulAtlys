package com.soulatlys.matter;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.safety.SafetyService;
import com.soulatlys.tarot.TarotService;
import com.soulatlys.tarot.TarotService.Theme;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 问一件事：每件事一张牌，不占每日一牌的次数；过几天回来说说后来怎么样了。
 * 同一件事要等有了新进展（好转了、更难了），并且不在同一个东京日期，才能再抽一张，免得反复抽到满意为止。
 * 写下的事只有本人能看到，通知和邮件里都不放。
 */
@Service
public class MatterService {

    /** 场景只决定用哪个主题的牌义，场景自己的提问和做法在网页里（web/src/i18n/scenes.ts） */
    public enum Scene {
        CRUSH(Theme.LOVE), TOGETHER(Theme.LOVE), CONFLICT(Theme.LOVE), LETGO(Theme.LOVE),
        JOB(Theme.WORK), STUDY(Theme.WORK), PEOPLE(Theme.PEOPLE), UNSURE(Theme.SELF);

        final Theme theme;

        Scene(Theme theme) {
            this.theme = theme;
        }
    }

    public enum Outcome {
        BETTER, SAME, HARDER, OVER;

        /** 有了新进展，可以为这件事再抽一张 */
        boolean moved() {
            return this == BETTER || this == HARDER;
        }
    }

    static final String OPEN = "OPEN", DONE = "DONE";
    /** 约好的那天，东京时间 19 点以后才发提醒 */
    static final int REMIND_HOUR = 19;
    static final int MAX_ASK_DAYS = 30;
    private static final int LIST_LIMIT = 200;

    public record Answer(Outcome outcome, String note, String at) {}

    public record Draw(int no, String date, TarotService.Reading reading, List<Answer> answers) {}

    public record Matter(long id, int rev, Scene scene, String question, String status, String askOn, boolean askMail,
                         boolean crisis, boolean canDraw, boolean drewToday, String createdAt, List<Draw> draws) {}

    /** 列表、首页和牌历里的一行。outcome 是最近一次的后续，code 是最近一张牌 */
    public record Brief(long id, Scene scene, String question, String status, String askOn, String date, String code,
                        Outcome outcome, int draws) {}

    private record Row(long id, long userId, String drawKey, String scene, String question, String status, LocalDate askOn,
                       boolean askMail, int rev, LocalDateTime createdAt) {}

    private record CardRow(long matterId, int drawNo, String cardCode, LocalDate tokyoDate) {}

    private record AnswerRow(long matterId, int drawNo, String outcome, String note, LocalDateTime createdAt) {}

    private record Due(long id, long userId, LocalDate askOn, boolean askMail) {}

    private static final String FIELDS =
            "select id, user_id, draw_key, scene, question, status, ask_on, ask_mail, rev, created_at from matter ";

    private final JdbcClient db;
    private final TarotService tarot;
    private final Times times;
    private final NotificationService notifications;

    private final SafetyService safety;

    public MatterService(JdbcClient db, TarotService tarot, Times times, NotificationService notifications, SafetyService safety) {
        this.safety = safety;
        this.db = db;
        this.tarot = tarot;
        this.times = times;
        this.notifications = notifications;
    }

    // ---------- 抽牌 ----------

    /** 不登录也能抽。这里什么都不存：牌由 key 算出，之后登录保存还是这一张 */
    public Draw preview(String key, Scene scene, Lang lang) {
        checkKey(key);
        return new Draw(1, times.today().toString(), reading(cardFor(key, 1, Set.of()), scene, lang), List.of());
    }

    @Transactional
    public Matter save(long userId, String key, Scene scene, String question, Integer askIn, boolean askMail, Lang lang) {
        checkKey(key);
        if (safety.crisis(question)) askIn = null;
        lockUser(userId);
        var existing = db.sql(FIELDS + "where user_id = :u and draw_key = :k").param("u", userId).param("k", key).query(Row.class).optional();
        if (existing.isPresent()) return view(existing.get(), lang);
        var now = times.nowUtc();
        db.sql("""
                        insert into matter (user_id, draw_key, scene, question, status, ask_on, ask_mail, ask_sent, rev, created_at, updated_at)
                        values (:u, :k, :s, :q, 'OPEN', :on, :mail, false, 0, :t, :t)""")
                .param("u", userId).param("k", key).param("s", scene.name()).param("q", question)
                .param("on", askDate(askIn)).param("mail", askIn != null && askMail).param("t", now).update();
        var row = db.sql(FIELDS + "where user_id = :u and draw_key = :k").param("u", userId).param("k", key).query(Row.class).single();
        addCard(row.id(), 1, cardFor(key, 1, Set.of()));
        return view(row, lang);
    }

    /** 同一件事有了新进展，再抽一张；不会抽到这件事已经出现过的牌 */
    @Transactional
    public Matter drawAgain(long userId, long id, int rev, Lang lang) {
        var row = locked(userId, id, rev);
        var view = view(row, lang);
        if (!view.canDraw()) throw ApiException.conflict("MATTER_NO_NEWS", "这件事有了新进展，第二天起可以再抽一张");
        int no = view.draws().size() + 1;
        var seen = new java.util.HashSet<String>();
        view.draws().forEach(d -> seen.add(d.reading().card().code()));
        addCard(id, no, cardFor(row.drawKey(), no, seen));
        touch(id);
        return get(userId, id, lang);
    }

    // ---------- 后续 ----------

    /** 说说后来怎么样了。“过去了”会了结这件事，其他结果可以再约一次 */
    @Transactional
    public Matter answer(long userId, long id, int rev, Outcome outcome, String note, Integer askIn, boolean askMail, Lang lang) {
        var row = locked(userId, id, rev);
        if (!OPEN.equals(row.status())) throw ApiException.conflict("MATTER_DONE", "这件事已经过去了");
        int no = db.sql("select max(draw_no) from matter_card where matter_id = :m").param("m", id).query(Integer.class).single();
        db.sql("insert into matter_answer (matter_id, draw_no, outcome, note, created_at) values (:m, :n, :o, :t, :at)")
                .param("m", id).param("n", no).param("o", outcome.name()).param("t", note).param("at", times.nowUtc()).update();
        boolean over = outcome == Outcome.OVER;
        db.sql("update matter set status = :s where id = :m").param("s", over ? DONE : OPEN).param("m", id).update();
        setAsk(id, over || safety.crisis(note) ? null : askIn, askMail);
        return get(userId, id, lang);
    }

    /** 改约或取消。askIn 为 null 时不再问 */
    @Transactional
    public Matter ask(long userId, long id, Integer askIn, boolean askMail, Lang lang) {
        var row = locked(userId, id, null);
        if (!OPEN.equals(row.status())) throw ApiException.conflict("MATTER_DONE", "这件事已经过去了");
        setAsk(id, askIn, askMail);
        return get(userId, id, lang);
    }

    @Transactional
    public void delete(long userId, long id) {
        int n = db.sql("delete from matter where id = :m and user_id = :u").param("m", id).param("u", userId).update();
        if (n != 1) throw notFound();
    }

    // ---------- 读取 ----------

    @Transactional(readOnly = true)
    public Matter get(long userId, long id, Lang lang) {
        return view(db.sql(FIELDS + "where id = :m and user_id = :u").param("m", id).param("u", userId)
                .query(Row.class).optional().orElseThrow(MatterService::notFound), lang);
    }

    /** 新的在前 */
    @Transactional(readOnly = true)
    public List<Brief> list(long userId) {
        return briefs(db.sql(FIELDS + "where user_id = :u order by id desc limit " + LIST_LIMIT).param("u", userId).query(Row.class).list(), userId);
    }

    /** 约好的日子到了、还没回答的一件事；有几件时先问最早约的 */
    @Transactional(readOnly = true)
    public Brief due(long userId) {
        var rows = db.sql(FIELDS + "where user_id = :u and status = 'OPEN' and ask_on <= :today order by ask_on, id limit 1")
                .param("u", userId).param("today", times.today()).query(Row.class).list();
        return rows.isEmpty() ? null : briefs(rows, userId).getFirst();
    }

    // ---------- 定时提醒 ----------

    /** 每分钟看一次。用带条件的更新认领，多个实例同时运行时只有一个能发出去 */
    @Scheduled(fixedDelay = 60_000, initialDelay = 45_000)
    @Transactional
    public int sendDue() {
        if (times.nowUtc().atOffset(java.time.ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO).getHour() < REMIND_HOUR) return 0;
        var due = db.sql("select id, user_id, ask_on, ask_mail from matter where ask_sent = false and ask_on <= :today and status = 'OPEN'")
                .param("today", times.today()).query(Due.class).list();
        int sent = 0;
        for (Due d : due) {
            int claimed = db.sql("update matter set ask_sent = true where id = :m and ask_sent = false and ask_on = :on and status = 'OPEN'")
                    .param("m", d.id()).param("on", d.askOn()).update();
            if (claimed != 1) continue;
            notifications.send(d.userId(), "MATTER_FOLLOWUP", Map.of(), "/ask/" + d.id(), d.askMail());
            sent++;
        }
        return sent;
    }

    // ---------- 内部 ----------

    private String cardFor(String key, int no, Set<String> seen) {
        return tarot.pick("matter|" + key + "|" + no, seen);
    }

    private TarotService.Reading reading(String code, Scene scene, Lang lang) {
        return tarot.reading(code, scene.theme, lang);
    }

    private void addCard(long id, int no, String code) {
        db.sql("insert into matter_card (matter_id, draw_no, card_code, tokyo_date) values (:m, :n, :c, :d)")
                .param("m", id).param("n", no).param("c", code).param("d", times.today()).update();
    }

    private void setAsk(long id, Integer askIn, boolean askMail) {
        db.sql("update matter set ask_on = :on, ask_mail = :mail, ask_sent = false where id = :m")
                .param("on", askDate(askIn)).param("mail", askIn != null && askMail).param("m", id).update();
        touch(id);
    }

    private void touch(long id) {
        db.sql("update matter set rev = rev + 1, updated_at = :t where id = :m").param("t", times.nowUtc()).param("m", id).update();
    }

    private LocalDate askDate(Integer askIn) {
        if (askIn == null) return null;
        if (askIn < 1 || askIn > MAX_ASK_DAYS) throw ApiException.badRequest("ASK_DAYS_INVALID", "请选择 1 到 30 天后");
        return times.today().plusDays(askIn);
    }

    /** 和注销、清空用同一把用户行锁，避免清空之后又写进来 */
    private void lockUser(long userId) {
        if (db.sql("select id from app_user where id = :u and status = 'ACTIVE' for update").param("u", userId)
                .query(Long.class).optional().isEmpty()) throw ApiException.unauthorized();
    }

    private Row locked(long userId, long id, Integer rev) {
        var row = db.sql(FIELDS + "where id = :m and user_id = :u for update").param("m", id).param("u", userId)
                .query(Row.class).optional().orElseThrow(MatterService::notFound);
        if (rev != null && row.rev() != rev) throw ApiException.conflict("MATTER_CONFLICT", "这件事在别处更新过了，请先载入最新内容");
        return row;
    }

    private Matter view(Row row, Lang lang) {
        var scene = Scene.valueOf(row.scene());
        var answers = answers("a.matter_id = :x", row.id()).getOrDefault(row.id(), List.of());
        List<Draw> draws = new ArrayList<>();
        for (CardRow c : cards("c.matter_id = :x", row.id()).getOrDefault(row.id(), List.of())) {
            draws.add(new Draw(c.drawNo(), c.tokyoDate().toString(), reading(c.cardCode(), scene, lang),
                    answers.stream().filter(a -> a.drawNo() == c.drawNo())
                            .map(a -> new Answer(Outcome.valueOf(a.outcome()), a.note(), Times.iso(a.createdAt()))).toList()));
        }
        var last = draws.getLast();
        boolean drewToday = last.date().equals(times.today().toString());
        // 从已保存的内容重算，旧记录、刷新和跨设备访问共用同一判断。
        boolean crisis = safety.crisis(row.question()) || answers.stream().anyMatch(a -> safety.crisis(a.note()));
        boolean moved = !crisis && OPEN.equals(row.status()) && !last.answers().isEmpty() && last.answers().getLast().outcome().moved();
        return new Matter(row.id(), row.rev(), scene, row.question(), row.status(), row.askOn() == null ? null : row.askOn().toString(),
                row.askMail(), crisis, moved && !drewToday, moved && drewToday, Times.iso(row.createdAt()), draws);
    }

    private List<Brief> briefs(List<Row> rows, long userId) {
        if (rows.isEmpty()) return List.of();
        String mine = ".matter_id in (select id from matter where user_id = :x)";
        var cards = cards("c" + mine, userId);
        var answers = answers("a" + mine, userId);
        return rows.stream().map(r -> {
            var drawn = cards.get(r.id());
            var said = answers.getOrDefault(r.id(), List.of());
            return new Brief(r.id(), Scene.valueOf(r.scene()), r.question(), r.status(), r.askOn() == null ? null : r.askOn().toString(),
                    drawn.getLast().tokyoDate().toString(), drawn.getLast().cardCode(),
                    said.isEmpty() ? null : Outcome.valueOf(said.getLast().outcome()), drawn.size());
        }).toList();
    }

    private Map<Long, List<CardRow>> cards(String where, long x) {
        Map<Long, List<CardRow>> out = new HashMap<>();
        db.sql("select matter_id, draw_no, card_code, tokyo_date from matter_card c where " + where + " order by matter_id, draw_no")
                .param("x", x).query(CardRow.class).list().forEach(c -> out.computeIfAbsent(c.matterId(), k -> new ArrayList<>()).add(c));
        return out;
    }

    private Map<Long, List<AnswerRow>> answers(String where, long x) {
        Map<Long, List<AnswerRow>> out = new HashMap<>();
        db.sql("select matter_id, draw_no, outcome, note, created_at from matter_answer a where " + where + " order by matter_id, id")
                .param("x", x).query(AnswerRow.class).list().forEach(a -> out.computeIfAbsent(a.matterId(), k -> new ArrayList<>()).add(a));
        return out;
    }

    private static void checkKey(String key) {
        if (key == null || !key.matches("[0-9A-Za-z-]{16,40}")) throw ApiException.badRequest("KEY_INVALID", "缺少这件事的编号");
    }

    private static ApiException notFound() {
        return ApiException.notFound("MATTER_NOT_FOUND", "找不到这件事");
    }
}
