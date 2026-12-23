package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.talk.TalkStore.BookingRow;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 谈完以后：本人约好几天后回来看看，那件事后来怎么样了。
 * 只有本人能看到，不给服务者和运营看，通知和邮件里也不写和谁谈过。不约就不问。
 */
@Service
public class FollowUpService {

    public enum Outcome { BETTER, SAME, HARDER, OVER }

    /** 约好的那天，东京时间 19 点以后才发提醒，和“问一件事”一样 */
    static final int REMIND_HOUR = 19;
    static final int MAX_ASK_DAYS = 30;

    public record FollowUp(String askOn, boolean askMail, Outcome outcome, String answeredAt) {}

    /** 首页的一行：哪一场，什么时候谈的 */
    public record Due(String code, String startsAt) {}

    private record Row(LocalDate askOn, boolean askMail, String outcome, LocalDateTime answeredAt) {}

    private record DueRow(String code, LocalDateTime startsAt) {}

    private record Ask(long bookingId, long userId, String code, LocalDate askOn, boolean askMail) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final NotificationService notifications;

    public FollowUpService(TalkStore store, Times times, Features features, NotificationService notifications) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.notifications = notifications;
    }

    /** 约好、改约或取消；askIn 为 null 时不再问 */
    @Transactional
    public void ask(Viewer viewer, String code, Integer askIn, boolean mail) {
        var b = talked(viewer, code);
        save(b, askIn, mail);
    }

    /** 说说后来怎么样了。“过去了”就不再问，其他结果可以再约一次 */
    @Transactional
    public void answer(Viewer viewer, String code, Outcome outcome, Integer askIn, boolean mail) {
        var b = talked(viewer, code);
        save(b, outcome == Outcome.OVER ? null : askIn, mail);
        store.db.sql("update booking_followup set outcome = :o, answered_at = :t where booking_id = :b")
                .param("o", outcome.name()).param("t", times.nowUtc()).param("b", b.id()).update();
    }

    /** 约好的日子到了、还没回答的一场；有几场时先问最早约的 */
    @Transactional(readOnly = true)
    public Due due(Viewer viewer) {
        features.requireServices();
        if (!viewer.loggedIn()) return null;
        return store.db.sql("""
                        select b.code, b.starts_at from booking_followup f join booking b on b.id = f.booking_id
                        where f.user_id = :u and f.ask_on <= :today order by f.ask_on, f.booking_id limit 1""")
                .param("u", viewer.userId()).param("today", times.today()).query(DueRow.class).optional()
                .map(r -> new Due(r.code(), Times.iso(r.startsAt()))).orElse(null);
    }

    Optional<FollowUp> of(long bookingId) {
        return store.db.sql("select ask_on, ask_mail, outcome, answered_at from booking_followup where booking_id = :b")
                .param("b", bookingId).query(Row.class).optional()
                .map(r -> new FollowUp(r.askOn() == null ? null : r.askOn().toString(), r.askMail(),
                        r.outcome() == null ? null : Outcome.valueOf(r.outcome()), r.answeredAt() == null ? null : Times.iso(r.answeredAt())));
    }

    /** 由 SessionClock 定时调用。用带条件的更新认领，多个实例同时运行时只有一个能发出去 */
    @Transactional
    public int sendDue() {
        if (times.nowUtc().atOffset(ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO).getHour() < REMIND_HOUR) return 0;
        var due = store.db.sql("""
                        select f.booking_id, f.user_id, b.code, f.ask_on, f.ask_mail from booking_followup f
                        join booking b on b.id = f.booking_id where f.ask_sent = false and f.ask_on <= :today""")
                .param("today", times.today()).query(Ask.class).list();
        int sent = 0;
        for (Ask a : due) {
            int claimed = store.db.sql("update booking_followup set ask_sent = true where booking_id = :b and ask_sent = false and ask_on = :on")
                    .param("b", a.bookingId()).param("on", a.askOn()).update();
            if (claimed != 1) continue;
            notifications.send(a.userId(), "TALK_FOLLOWUP", Map.of(), "/talk/bookings/" + a.code(), a.askMail());
            sent++;
        }
        return sent;
    }

    // ---------- 内部 ----------

    /** 本人的、真正谈过的一场。先锁用户再锁预约，和注销用同一把锁，避免清空之后又写进来 */
    private BookingRow talked(Viewer viewer, String code) {
        features.requireServices();
        long userId = viewer.requireUser();
        if (store.db.sql("select id from app_user where id = :u and status = 'ACTIVE' for update").param("u", userId)
                .query(Long.class).optional().isEmpty()) throw ApiException.unauthorized();
        var b = store.booking(code).filter(x -> x.userId() == userId)
                .orElseThrow(() -> ApiException.notFound("BOOKING_NOT_FOUND", "找不到这个预约"));
        b = store.lockBooking(b.id());
        if (!BookingService.canReview(b)) throw ApiException.conflict("REVIEW_CLOSED", "这个预约还不能回顾");
        return b;
    }

    private void save(BookingRow b, Integer askIn, boolean mail) {
        if (askIn != null && (askIn < 1 || askIn > MAX_ASK_DAYS)) throw ApiException.badRequest("ASK_DAYS_INVALID", "请选择 1 到 30 天后");
        var on = askIn == null ? null : times.today().plusDays(askIn);
        boolean byMail = askIn != null && mail;
        int updated = store.db.sql("update booking_followup set ask_on = :on, ask_mail = :m, ask_sent = false where booking_id = :b")
                .param("on", on).param("m", byMail).param("b", b.id()).update();
        if (updated == 0) {
            store.db.sql("insert into booking_followup (booking_id, user_id, ask_on, ask_mail, ask_sent) values (:b, :u, :on, :m, false)")
                    .param("b", b.id()).param("u", b.userId()).param("on", on).param("m", byMail).update();
        }
    }
}
