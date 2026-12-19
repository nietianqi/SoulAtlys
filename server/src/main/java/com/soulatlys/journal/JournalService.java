package com.soulatlys.journal;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.community.Boards;
import com.soulatlys.notify.NotificationService;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 记录、回顾与行动时间线（PRD F03）。
 * 时间线只记行动：写下一步（STEP）、三种回顾结果（TRIED / NOT_YET / CHANGED）、结束（ENDED）和重新打开（REOPENED）。
 * 只打开详情不算回顾。提醒到点只发“你有一条回顾提醒”，通知和邮件里都不放记录内容。
 */
@Service
public class JournalService {

    public static final Set<String> OUTCOMES = Set.of("TRIED", "NOT_YET", "CHANGED");
    /** 记录的主题沿用社区七个板块（也是专业测评的七个方向），不选就是“其他” */
    public static final Set<String> TOPICS = Boards.ALL.stream().map(Boards.Board::code).collect(Collectors.toUnmodifiableSet());
    /** 提醒最远可以设到 90 天后 */
    static final Duration MAX_REMIND_AHEAD = Duration.ofDays(90);

    public record Text(String title, String topic, String fact, String feeling, String nextStep) {
        String all() {
            return String.join("\n", java.util.stream.Stream.of(title, fact, feeling, nextStep).filter(Objects::nonNull).toList());
        }
    }

    public record EventDto(long id, long entryId, String kind, String step, String note, String at) {}

    public record TimelineItem(long id, long entryId, String title, String topic, String kind, String step, String note, String at) {}

    record Counts(int reviews, int tried) {}

    private record EventRow(long id, long entryId, String kind, String step, String note, LocalDateTime createdAt) {}

    private record TimelineRow(long id, long entryId, String title, String topic, String kind, String step, String note, LocalDateTime createdAt) {}

    private record CountRow(long entryId, String kind, long n) {}

    private record Due(long id, long userId, LocalDateTime remindAt, boolean remindMail) {}

    private final JournalEntryRepository entries;
    private final JdbcClient db;
    private final Times times;
    private final NotificationService notifications;

    public JournalService(JournalEntryRepository entries, JdbcClient db, Times times, NotificationService notifications) {
        this.entries = entries;
        this.db = db;
        this.times = times;
        this.notifications = notifications;
    }

    // ---------- 读取 ----------

    JournalEntry owned(long userId, long id) {
        return entries.findById(id)
                .filter(e -> Objects.equals(e.getUserId(), userId))
                .orElseThrow(() -> ApiException.notFound("ENTRY_NOT_FOUND", "找不到这条记录"));
    }

    List<EventDto> events(long entryId) {
        return db.sql("select id, entry_id, kind, step, note, created_at from journal_event where entry_id = :e order by created_at desc, id desc")
                .param("e", entryId).query(EventRow.class).list().stream()
                .map(r -> new EventDto(r.id(), r.entryId(), r.kind(), r.step(), r.note(), Times.iso(r.createdAt())))
                .toList();
    }

    /** 每条记录回顾了几次、其中几次是“试过了”。“还没试”也算一次回顾，但不算尝试。 */
    Map<Long, Counts> counts(long userId) {
        Map<Long, int[]> acc = new HashMap<>();
        db.sql("select entry_id, kind, count(*) as n from journal_event where user_id = :u and kind in ('TRIED', 'NOT_YET', 'CHANGED') group by entry_id, kind")
                .param("u", userId).query(CountRow.class).list()
                .forEach(r -> {
                    int[] c = acc.computeIfAbsent(r.entryId(), k -> new int[2]);
                    c[0] += (int) r.n();
                    if ("TRIED".equals(r.kind())) c[1] += (int) r.n();
                });
        Map<Long, Counts> out = new HashMap<>();
        acc.forEach((k, v) -> out.put(k, new Counts(v[0], v[1])));
        return out;
    }

    /** 某段东京日期内的行动，按时间倒序；topic 为 NONE 时只看没选主题的记录 */
    List<TimelineItem> timeline(long userId, LocalDate from, LocalDate to, String topic) {
        String filter = topic == null ? "" : "NONE".equals(topic) ? " and e.topic is null" : " and e.topic = :t";
        var sql = db.sql("select v.id, v.entry_id, e.title, e.topic, v.kind, v.step, v.note, v.created_at "
                        + "from journal_event v join journal_entry e on e.id = v.entry_id "
                        + "where v.user_id = :u and v.created_at >= :from and v.created_at < :to" + filter
                        + " order by v.created_at desc, v.id desc limit 300")
                .param("u", userId).param("from", Times.tokyoStartUtc(from)).param("to", Times.tokyoStartUtc(to.plusDays(1)));
        if (topic != null && !"NONE".equals(topic)) sql = sql.param("t", topic);
        return sql.query(TimelineRow.class).list().stream()
                .map(r -> new TimelineItem(r.id(), r.entryId(), r.title(), r.topic(), r.kind(), r.step(), r.note(), Times.iso(r.createdAt())))
                .toList();
    }

    // ---------- 修改 ----------

    @Transactional
    public JournalEntry create(long userId, String clientKey, Text text, String sourceKind, String sourceLabel, String remindAt, boolean remindMail) {
        if (clientKey != null) {
            var existing = entries.findByUserIdAndClientKey(userId, clientKey);
            if (existing.isPresent()) return existing.get();
        }
        requireSomething(text);
        var now = times.nowUtc();
        var entry = new JournalEntry(userId, clientKey, sourceKind, sourceKind == null ? null : sourceLabel, now);
        boolean newStep = entry.write(text.title(), text.topic(), text.fact(), text.feeling(), text.nextStep(), now);
        entries.save(entry);
        if (newStep) event(entry, "STEP", entry.getNextStep(), null, now);
        if (remindAt != null) setReminder(entry, remindAt, remindMail, now);
        return entry;
    }

    @Transactional
    public JournalEntry update(long userId, long id, int rev, Text text) {
        var entry = owned(userId, id);
        checkRev(entry, rev);
        requireSomething(text);
        var now = times.nowUtc();
        if (entry.write(text.title(), text.topic(), text.fact(), text.feeling(), text.nextStep(), now)) {
            event(entry, "STEP", entry.getNextStep(), null, now);
        }
        return entry;
    }

    /**
     * 回顾当前这一步：试过了、还没试、换个办法三选一。回顾后取消这次的提醒；
     * 还没试或换了办法时可以另设一个提醒日期，生成新的提醒。
     */
    @Transactional
    public JournalEntry review(long userId, long id, int rev, String outcome, String note, String newStep, String remindAt, boolean remindMail) {
        var entry = owned(userId, id);
        checkRev(entry, rev);
        if (!entry.pending()) throw ApiException.conflict("NOT_PENDING", "这条记录现在没有待回顾的下一步");
        if (!OUTCOMES.contains(outcome)) throw ApiException.badRequest("OUTCOME_INVALID", "回顾结果只能是 TRIED、NOT_YET 或 CHANGED");
        if ("CHANGED".equals(outcome) && newStep == null) throw ApiException.badRequest("STEP_REQUIRED", "换个办法时请写下新的下一步");
        var now = times.nowUtc();
        String step = entry.getNextStep();
        event(entry, outcome, step, note, now);
        entry.cancelReminder();
        switch (outcome) {
            case "TRIED" -> entry.markTried(now);
            case "CHANGED" -> {
                entry.write(entry.getTitle(), entry.getTopic(), entry.getFact(), entry.getFeeling(), newStep, now);
                // 同一时刻的行动按写入顺序排（id），新的一步排在“换个办法”之后
                event(entry, "STEP", newStep, null, now);
            }
            default -> entry.touch(now);
        }
        if (remindAt != null) setReminder(entry, remindAt, remindMail, now);
        return entry;
    }

    @Transactional
    public JournalEntry reminder(long userId, long id, String remindAt, boolean remindMail) {
        var entry = owned(userId, id);
        var now = times.nowUtc();
        if (remindAt == null) entry.remind(null, false, now);
        else setReminder(entry, remindAt, remindMail, now);
        return entry;
    }

    @Transactional
    public JournalEntry end(long userId, long id) {
        var entry = owned(userId, id);
        if (JournalEntry.OPEN.equals(entry.getStatus())) {
            var now = times.nowUtc();
            entry.end(now);
            event(entry, "ENDED", entry.getNextStep(), null, now);
        }
        return entry;
    }

    @Transactional
    public JournalEntry reopen(long userId, long id) {
        var entry = owned(userId, id);
        if (JournalEntry.ENDED.equals(entry.getStatus())) {
            var now = times.nowUtc();
            entry.reopen(now);
            event(entry, "REOPENED", entry.getNextStep(), null, now);
        }
        return entry;
    }

    @Transactional
    public void delete(long userId, long id) {
        // 时间线里这条记录的行动随数据库外键一起删除
        entries.delete(owned(userId, id));
    }

    // ---------- 定时提醒 ----------

    /**
     * 每分钟检查一次到点的回顾提醒。发之前再确认一次：记录还在待回顾、提醒时间没有被改过。
     * 用带条件的更新清空提醒，多个实例同时运行时只有一个能发出去。
     */
    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    @Transactional
    public int sendDueReminders() {
        var now = times.nowUtc();
        var due = db.sql("select id, user_id, remind_at, remind_mail from journal_entry where remind_at is not null and remind_at <= :now")
                .param("now", now).query(Due.class).list();
        int sent = 0;
        for (Due d : due) {
            int claimed = db.sql("update journal_entry set remind_at = null, remind_mail = false where id = :id and remind_at = :at "
                            + "and status = 'OPEN' and next_step is not null and step_tried = false")
                    .param("id", d.id()).param("at", d.remindAt()).update();
            if (claimed == 1) {
                notifications.send(d.userId(), "REVIEW_REMINDER", Map.of(), "/journal/" + d.id(), d.remindMail());
                sent++;
            } else {
                // 记录已经结束、试过了或改了时间：这条旧任务作废
                db.sql("update journal_entry set remind_at = null, remind_mail = false where id = :id and remind_at = :at")
                        .param("id", d.id()).param("at", d.remindAt()).update();
            }
        }
        return sent;
    }

    // ---------- 内部 ----------

    private void setReminder(JournalEntry entry, String remindAt, boolean mail, LocalDateTime now) {
        if (!entry.pending()) throw ApiException.badRequest("REMIND_NEEDS_STEP", "写下还没试过的下一步后才能设回顾提醒");
        var at = Times.parseUtc(remindAt);
        if (!at.isAfter(now) || at.isAfter(now.plus(MAX_REMIND_AHEAD))) {
            throw ApiException.badRequest("REMIND_INVALID", "提醒时间要在现在之后、90 天以内");
        }
        entry.remind(at, mail, now);
    }

    private void event(JournalEntry entry, String kind, String step, String note, LocalDateTime at) {
        db.sql("insert into journal_event (entry_id, user_id, kind, step, note, created_at) values (:e, :u, :k, :s, :n, :t)")
                .param("e", entry.getId()).param("u", entry.getUserId()).param("k", kind).param("s", step).param("n", note).param("t", at)
                .update();
    }

    private static void checkRev(JournalEntry entry, int rev) {
        if (entry.getRev() != rev) throw ApiException.conflict("ENTRY_CONFLICT", "这条记录在别处改过了，请先载入最新版本");
    }

    private static void requireSomething(Text text) {
        if (text.fact() == null && text.feeling() == null && text.nextStep() == null) {
            throw ApiException.badRequest("ENTRY_EMPTY", "事实、感受、下一步至少写一项");
        }
    }
}
