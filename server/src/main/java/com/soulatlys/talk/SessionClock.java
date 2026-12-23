package com.soulatlys.talk;

import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.talk.ServiceRules.Party;
import com.soulatlys.talk.TalkStore.BookingRow;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 按时间推进的预约状态（每 30 秒一次，可重复执行）：锁过期释放、付款超时转财务查单、会谈前提醒、
 * 开场 10 分钟缺席待核、到点结束并按有效时长退款和计算分账、清理过期的文字倾诉消息、提醒约好回来看看的会谈。
 */
@Component
public class SessionClock {

    private static final Logger log = LoggerFactory.getLogger(SessionClock.class);

    private final TalkStore store;
    private final Times times;
    private final TransactionTemplate tx;
    private final WaitlistService waitlist;
    private final RefundService refunds;
    private final RoomService rooms;
    private final NotificationService notifications;
    private final BookingService bookings;
    private final FollowUpService followUps;
    private final boolean enabled;

    public SessionClock(TalkStore store, Times times, TransactionTemplate tx, WaitlistService waitlist, RefundService refunds,
                        RoomService rooms, NotificationService notifications, BookingService bookings, FollowUpService followUps, AppProperties props,
                        @org.springframework.beans.factory.annotation.Value("${app.jobs:true}") boolean jobs) {
        this.store = store;
        this.times = times;
        this.tx = tx;
        this.waitlist = waitlist;
        this.refunds = refunds;
        this.rooms = rooms;
        this.notifications = notifications;
        this.bookings = bookings;
        this.followUps = followUps;
        // 测试里关掉定时执行，由测试直接调用 tick() 并控制时间
        this.enabled = jobs && props.stage() >= 2;
    }

    @Scheduled(fixedDelay = 30_000, initialDelay = 20_000)
    void scheduled() {
        if (enabled) tick();
    }

    public void tick() {
        var now = times.nowUtc();
        each(store.bookingsByStatus(List.of("LOCKED", "CONFIRMING")), b -> expireLock(b, now));
        escalatePayments(now);
        each(store.bookingsByStatus(List.of("BOOKED")), b -> remind(b, now));
        each(store.bookingsByStatus(List.of("BOOKED", "IN_PROGRESS")), b -> checkAbsence(b, now));
        each(store.bookingsByStatus(List.of("BOOKED", "IN_PROGRESS")), b -> finish(b, now));
        tx.executeWithoutResult(s -> {
            // 文字倾诉消息保存 30 日后删除（有争议的单另行保全，首版未做争议工单）
            store.db.sql("delete from room_message where booking_id in (select id from booking where ends_at < :t)")
                    .param("t", now.minusDays(ServiceRules.MESSAGE_DAYS)).update();
            waitlist.expire();
        });
        followUps.sendDue();
    }

    private void each(List<BookingRow> rows, java.util.function.Consumer<BookingRow> action) {
        for (var b : rows) {
            try {
                tx.executeWithoutResult(s -> {
                    var current = store.lockBooking(b.id());
                    // 扫描与加锁之间可能发生付款、取消或改期，过时任务交给下轮重新判断。
                    if (current.status().equals(b.status()) && current.slotId() == b.slotId()) action.accept(current);
                });
            } catch (RuntimeException e) {
                log.error("处理预约 {} 时出错", b.code(), e);
            }
        }
    }

    /** 锁到期释放时段。付款确认中的单只释放时段，原单继续查账，不再延长锁定 */
    private void expireLock(BookingRow b, LocalDateTime now) {
        if (now.isBefore(b.lockUntil())) return;
        if ("LOCKED".equals(b.status())) store.setBookingStatus(b.id(), "LOCKED", "LOCK_EXPIRED", now);
        if (store.releaseSlot(b.slotId(), b.id())) waitlist.onSlotFreed(b.slotId());
    }

    /** 支付未决超过 15 分钟转财务查单并告知用户 */
    private void escalatePayments(LocalDateTime now) {
        var stale = store.db.sql("select order_no from payment_order where status = 'CONFIRMING' and escalated = false and created_at <= :t")
                .param("t", now.minus(ServiceRules.PAYMENT_ESCALATE)).query(String.class).list();
        for (var orderNo : stale) {
            tx.executeWithoutResult(s -> {
                var o = store.lockOrder(orderNo);
                if (o.escalated() || !"CONFIRMING".equals(o.status())) return;
                store.db.sql("update payment_order set escalated = true, updated_at = :t where id = :id").param("t", now).param("id", o.id()).update();
                var b = store.booking(o.bookingId()).orElseThrow();
                notifications.send(o.userId(), "PAYMENT_CHECKING", Map.of("code", b.code()), "/talk/bookings/" + b.code() + "/result", true);
            });
        }
    }

    /** 会谈前 24 小时和 15 分钟提醒双方（拟定）。不写会谈主题和分享内容 */
    private void remind(BookingRow b, LocalDateTime now) {
        var left = java.time.Duration.between(now, b.startsAt());
        if (left.isNegative()) return;
        String reminded = b.reminded();
        if (reminded.contains("15m")) return;
        String when = null;
        if (left.compareTo(java.time.Duration.ofMinutes(15)) <= 0) {
            when = "15m";
        } else if (!reminded.contains("24h") && left.compareTo(java.time.Duration.ofHours(24)) <= 0
                && java.time.Duration.between(b.createdAt(), b.startsAt()).compareTo(java.time.Duration.ofHours(24)) > 0) {
            // 下单时离开始不足 24 小时的，不补发 24 小时提醒
            when = "24h";
        }
        if (when == null) return;
        String next = reminded + when + ",";
        store.db.sql("update booking set reminded = :r where id = :id").param("r", next).param("id", b.id()).update();
        var params = Map.of("code", b.code(), "at", Times.iso(b.startsAt()), "when", when, "kind", b.kind());
        notifications.send(b.userId(), "BOOKING_REMINDER", params, "/talk/bookings/" + b.code(), true);
        store.provider(b.providerId()).map(TalkStore.ProviderRow::userId).ifPresent(uid ->
                notifications.send(uid, "WORK_BOOKING_REMINDER", params, "/work", true));
    }

    /** 开场满 10 分钟仍有一方未加入：转缺席待核并冻结结算，由客服核实后处理 */
    private void checkAbsence(BookingRow b, LocalDateTime now) {
        if (now.isBefore(b.startsAt().plus(ServiceRules.NO_SHOW_AFTER))) return;
        boolean user = joined(b, Party.USER);
        boolean provider = joined(b, Party.PROVIDER);
        if (user && provider) return;
        String absent = !user && !provider ? "BOTH" : !user ? "USER" : "PROVIDER";
        store.db.sql("update booking set status = 'NO_SHOW_REVIEW', share_text = null, share_revoked = true, absent_party = :a, settlement = 'FROZEN', updated_at = :t where id = :id")
                .param("a", absent).param("t", now).param("id", b.id()).update();
        bookings.notifyBoth(b, "BOOKING_ABSENCE", b.startsAt());
    }

    private boolean joined(BookingRow b, Party party) {
        var openedAt = b.startsAt().minus(ServiceRules.ENTER_BEFORE);
        return store.db.sql("select count(*) from room_presence where booking_id = :b and party = :p and last_seen_at >= :o")
                .param("b", b.id()).param("p", party.name()).param("o", openedAt).query(Long.class).single() > 0;
    }

    /** 到点结束：按有效时长退未履约部分，计算分账。出现危机信号的单结算转人工复核 */
    private void finish(BookingRow b, LocalDateTime now) {
        if (now.isBefore(b.endsAt())) return;
        var waits = "TEXT".equals(b.mode()) ? ServiceRules.textWaits(rooms.messages(b.id()), b.startsAt(), b.endsAt()) : List.<ServiceRules.Span>of();
        int effective = ServiceRules.effectiveMinutes(rooms.spans(b.id(), Party.USER), rooms.spans(b.id(), Party.PROVIDER), waits,
                b.startsAt(), b.endsAt(), b.minutes());
        settle(b, effective, ServiceRules.shortfallRefund(b.price(), effective, b.minutes()), RefundService.Reason.SHORTFALL,
                b.crisis() ? "FROZEN" : "READY", now);
        notifications.send(b.userId(), "SESSION_ENDED", Map.of("code", b.code(), "minutes", String.valueOf(effective)),
                "/talk/bookings/" + b.code(), false);
    }

    /** 结束一单：记录有效分钟，退款（如有），按实付减成功退款计算服务者应收和平台留存 */
    public void settle(BookingRow b, int effective, int refund, RefundService.Reason reason, String settlement, LocalDateTime now) {
        var order = store.paidOrder(b.id());
        if (refund > 0 && order.isPresent()) refunds.refund(order.get().orderNo(), refund, reason);
        int refunded = store.paidOrder(b.id()).map(TalkStore.OrderRow::refunded).orElse(0);
        int paid = order.map(TalkStore.OrderRow::amount).orElse(0);
        int pending = order.map(o -> refunds.pending(o.id())).orElse(0);
        // 不得将退款失败或缺少付款凭据的金额分给服务者或平台。退款在途的先算好金额，到账后才转为待结算。
        // 核对登记的金额，而非本次调用的返回值（幂等重放时返回 0）。
        boolean unresolved = order.isEmpty() || refunded + pending < refund;
        if (pending > 0) settlement = "REFUNDING";
        if (order.map(TalkStore.OrderRow::disputed).orElse(false)) settlement = "FROZEN";
        if (unresolved) {
            settlement = "FROZEN";
            order.ifPresent(o -> store.db.sql("update payment_order set escalated = true, updated_at = :t where id = :id")
                    .param("t", now).param("id", o.id()).update());
        }
        var split = ServiceRules.split(b.kindEnum(), unresolved ? 0 : paid, refunded + pending);
        store.db.sql("""
                        update booking set status = 'COMPLETED', share_text = null, share_revoked = true, effective_minutes = :m, provider_amount = :p, platform_amount = :f,
                        settlement = :s, updated_at = :t where id = :id""")
                .param("m", effective).param("p", split.provider()).param("f", split.platform()).param("s", settlement)
                .param("t", now).param("id", b.id()).update();
    }
}
