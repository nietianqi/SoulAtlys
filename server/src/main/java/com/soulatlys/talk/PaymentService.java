package com.soulatlys.talk;

import com.soulatlys.common.Times;
import com.soulatlys.notify.NotificationService;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 处理支付渠道的通知（PRD F08 支付确认、F09 锁定截止与查账并行）。
 * 回调经验证且订单、金额、币种匹配才登记成功；同一事件只处理一次；已支付的订单不会因重复的成功通知再次发放。
 * 确认预约时在同一事务里验证：当前时间早于锁定截止、锁属于本单。恰好在截止时刻视为过期。
 * 锁已失效或会谈已开始时，即使时段仍空也不生成预约，生成唯一一笔全额退款。
 * 只有本单最近一次付款能确认或打回预约；被新付款取代的旧付款，迟到的失败通知不处理，迟到的成功全额退回。
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    public enum Result { SUCCEEDED, FAILED }

    /**
     * payRef 是渠道的付款凭证编号，以后退款要用。quiet 用在用户自己没付、收款页被关掉的时候：不算付款失败，不发通知。
     */
    public record Notice(String eventId, String orderNo, Result result, int amount, String currency, String payRef, boolean quiet) {
        public Notice(String eventId, String orderNo, Result result, int amount, String currency) {
            this(eventId, orderNo, result, amount, currency, null, false);
        }
    }

    private final TalkStore store;
    private final Times times;
    private final RefundService refunds;
    private final WaitlistService waitlist;
    private final NotificationService notifications;
    private final BookingService bookings;

    public PaymentService(TalkStore store, Times times, RefundService refunds, WaitlistService waitlist,
                          NotificationService notifications, BookingService bookings) {
        this.store = store;
        this.times = times;
        this.refunds = refunds;
        this.waitlist = waitlist;
        this.notifications = notifications;
        this.bookings = bookings;
    }

    /** 持卡人向银行提出争议：还没打给服务者的款先冻结，等财务处理 */
    @Transactional
    public void disputed(String payRef) {
        if (payRef.isBlank()) return;
        var ref = store.db.sql("select order_no from payment_order where channel_pay = :p").param("p", payRef).query(String.class).optional().orElse(null);
        if (ref == null) return;
        var b = store.lockBooking(store.order(ref).orElseThrow().bookingId());
        var now = times.nowUtc();
        store.db.sql("update payment_order set disputed = true, escalated = true, finance_alerted = false, updated_at = :t where order_no = :n").param("t", now).param("n", ref).update();
        store.db.sql("update booking set settlement = 'FROZEN', updated_at = :t where id = :id and settlement in ('READY', 'REFUNDING')")
                .param("t", now).param("id", b.id()).update();
        log.error("付款被提出争议，转人工处理：订单 {}", ref);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public void onNotice(Notice n) {
        var now = times.nowUtc();
        var ref = store.order(n.orderNo()).orElseThrow(() ->
                com.soulatlys.common.ApiException.notFound("ORDER_NOT_FOUND", "找不到这个订单"));
        // 金额异常只记录为异常观察，不能消耗正确付款的幂等标识。
        boolean mismatch = ref.amount() != n.amount() || !"JPY".equals(n.currency());
        String eventId = mismatch ? "mismatch-" + ref.orderNo() + "-" + n.amount() + "-" + n.currency() : n.eventId();
        long seen = store.db.sql("select count(*) from payment_event where event_id = :e").param("e", eventId).query(Long.class).single();
        if (seen > 0) return;
        try {
            store.db.sql("""
                            insert into payment_event (event_id, order_no, result, amount, currency, received_at)
                            values (:e, :o, :r, :a, :c, :t)""")
                    .param("e", eventId).param("o", n.orderNo()).param("r", n.result().name()).param("a", n.amount())
                    .param("c", n.currency()).param("t", now).update();
        } catch (DuplicateKeyException e) {
            return;
        }

        // 与取消、结算使用相同锁顺序。另一笔付款可能在等待预约锁时已提交。
        var b = store.lockBooking(ref.bookingId());
        var order = store.lockOrder(n.orderNo());
        now = times.nowUtc();
        if (mismatch) {
            // 金额不符：暂停发放并告警，转财务查单
            store.db.sql("update payment_order set escalated = true, finance_alerted = false, updated_at = :t where id = :id").param("t", now).param("id", order.id()).update();
            log.warn("支付通知金额或币种不符，暂停发放：订单 {}，通知 {} {}", order.orderNo(), n.amount(), n.currency());
            return;
        }
        // 只有本单最近一次付款能改变预约；更早的付款已被取代（它失败后用户才能再付）
        boolean current = store.latestOrder(b.id()).map(o -> o.id() == order.id()).orElse(false);

        if (n.result() == Result.FAILED) {
            // 已支付或已判失败的订单，再来的失败通知不再处理，不会把新一次付款打回可付状态
            if (!"CONFIRMING".equals(order.status())) return;
            store.db.sql("update payment_order set status = 'FAILED', updated_at = :t where id = :id").param("t", now).param("id", order.id()).update();
            if (!current) return;
            if ("CONFIRMING".equals(b.status())) {
                if (now.isBefore(b.lockUntil())) {
                    store.setBookingStatus(b.id(), "CONFIRMING", "LOCKED", now);
                } else {
                    store.setBookingStatus(b.id(), "CONFIRMING", "LOCK_EXPIRED", now);
                    if (store.releaseSlot(b.slotId(), b.id())) waitlist.onSlotFreed(b.slotId());
                }
            }
            if (!n.quiet()) notifications.send(b.userId(), "PAYMENT_FAILED", Map.of("code", b.code(), "until", Times.iso(b.lockUntil())),
                    "/talk/bookings/" + b.code() + "/result", true);
            return;
        }

        if ("PAID".equals(order.status())) return;
        store.db.sql("update payment_order set status = 'PAID', paid_at = :t, updated_at = :t, channel_pay = :p where id = :id")
                .param("t", now).param("p", n.payRef()).param("id", order.id()).update();

        if (!current) {
            // 被取代的旧付款后来到账：全额退回，不动预约，也不替换正在确认或已生效的付款
            refunds.refund(order.orderNo(), order.amount(), RefundService.Reason.LATE_PAYMENT);
            notifications.send(b.userId(), "PAYMENT_DUPLICATE", Map.of("code", b.code(), "amount", String.valueOf(order.amount())),
                    "/talk/bookings/" + b.code(), true);
            return;
        }
        boolean waiting = Set.of("LOCKED", "CONFIRMING").contains(b.status());
        // 会谈已开始（或恰好开始）就不再出票，即使锁还没到期
        if (waiting && now.isBefore(b.startsAt()) && store.bookLockedSlot(b.slotId(), b.id(), now)) {
            store.db.sql("update booking set status = 'BOOKED', updated_at = :t where id = :id").param("t", now).param("id", b.id()).update();
            waitlist.fulfilled(b);
            bookings.notifyBoth(b, "BOOKING_CONFIRMED", b.startsAt());
            return;
        }
        // 锁已失效、时段归属已改变或会谈已开始：不生成预约，迟到的成功付款自动全退
        if (waiting) {
            store.setBookingStatus(b.id(), b.status(), "LOCK_EXPIRED", now);
            if (store.releaseSlot(b.slotId(), b.id())) waitlist.onSlotFreed(b.slotId());
        }
        refunds.refund(order.orderNo(), order.amount(), RefundService.Reason.LATE_PAYMENT);
        notifications.send(b.userId(), "PAYMENT_LATE", Map.of("code", b.code(), "amount", String.valueOf(order.amount())),
                "/talk/bookings/" + b.code() + "/result", true);
    }
}
