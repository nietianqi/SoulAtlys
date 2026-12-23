package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.notify.DutyDesk;
import com.soulatlys.talk.TalkStore.BookingRow;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 会谈里出现危机信号时提醒值班客服（角色 SUPPORT），由客服在运营后台处理。
 * 列表和通知只写是哪一场，不放聊天内容。
 */
@Service
public class SafetyAlertService {

    /** 怎么处理的：已联系本人、服务者已跟进、确认没有危险 */
    public enum Result { CONTACTED, FOLLOWED, NO_DANGER }

    /** 一场会谈一行。lastId 是看到的最后一条，处理时带回来，之后新出现的不会被一起划掉 */
    public record Alert(String code, String kind, String mode, String lang, String providerName, String startsAt, String endsAt,
                        boolean live, int count, String firstAt, long lastId) {}

    private record Row(long bookingId, long n, LocalDateTime firstAt, long lastId) {}

    private final TalkStore store;
    private final Times times;
    private final DutyDesk desk;

    public SafetyAlertService(TalkStore store, Times times, DutyDesk desk) {
        this.store = store;
        this.times = times;
        this.desk = desk;
    }

    /** 同一场里还有没处理的提醒时只记一条，不重复通知 */
    void raise(BookingRow b) {
        boolean waiting = store.db.sql("select count(*) from safety_alert where booking_id = :b and handled_at is null")
                .param("b", b.id()).query(Long.class).single() > 0;
        store.db.sql("insert into safety_alert (booking_id, created_at) values (:b, :t)").param("b", b.id()).param("t", times.nowUtc()).update();
        if (!waiting) desk.call("OPS_SAFETY_ALERT", Map.of("code", b.code()), "会谈 " + b.code() + " 出现危机信号");
    }

    /** 还没处理的，最早的在前 */
    @Transactional(readOnly = true)
    public List<Alert> pending() {
        var now = times.nowUtc();
        return store.db.sql("""
                        select booking_id, count(*) as n, min(created_at) as first_at, max(id) as last_id from safety_alert
                        where handled_at is null group by booking_id order by min(created_at)""")
                .query(Row.class).list().stream().map(r -> {
                    var b = store.booking(r.bookingId()).orElseThrow();
                    return new Alert(b.code(), b.kind(), b.mode(), b.lang(), store.requireProvider(b.providerId()).name(),
                            Times.iso(b.startsAt()), Times.iso(b.endsAt()), now.isBefore(b.endsAt()), (int) r.n(), Times.iso(r.firstAt()), r.lastId());
                }).toList();
    }

    @Transactional
    public void handle(long actor, String code, Result result, long lastId) {
        var b = store.requireBooking(code);
        int n = store.db.sql("""
                        update safety_alert set handled_at = :t, handled_by = :a, result = :r
                        where booking_id = :b and handled_at is null and id <= :last""")
                .param("t", times.nowUtc()).param("a", actor).param("r", result.name()).param("b", b.id()).param("last", lastId).update();
        if (n == 0) throw ApiException.conflict("ALERT_HANDLED", "这条提醒已经处理过了");
    }
}
