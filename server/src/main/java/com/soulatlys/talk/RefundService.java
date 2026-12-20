package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Codes;
import com.soulatlys.common.Times;
import com.soulatlys.notify.NotificationService;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 退款（PRD F08 付款、续订与退款的判定）。提交前锁定订单；已成功加在途退款不得超过实付；
 * 同一订单同一原因只退一次（迟到付款、取消、未履约、缺席复核），重放请求不会重复退款。
 */
@Service
public class RefundService {

    private static final Logger log = LoggerFactory.getLogger(RefundService.class);

    public enum Reason { LATE_PAYMENT, CANCEL, SHORTFALL, PROVIDER_ABSENT, PROVIDER_CANCEL }

    private final TalkStore store;
    private final ObjectProvider<PaymentChannel> channel;
    private final NotificationService notifications;
    private final Times times;

    public RefundService(TalkStore store, ObjectProvider<PaymentChannel> channel, NotificationService notifications, Times times) {
        this.store = store;
        this.channel = channel;
        this.notifications = notifications;
        this.times = times;
    }

    /** 退款并返回实际受理的金额（同一原因已退过时返回 0） */
    @Transactional
    public int refund(String orderNo, int amount, Reason reason) {
        if (amount <= 0) return 0;
        var order = store.lockOrder(orderNo);
        if (!"PAID".equals(order.status())) throw ApiException.conflict("ORDER_NOT_PAID", "订单未支付，不能退款");
        long sameReason = store.db.sql("select count(*) from refund where order_id = :o and reason = :r")
                .param("o", order.id()).param("r", reason.name()).query(Long.class).single();
        if (sameReason > 0) return 0;
        long inFlight = store.db.sql("select coalesce(sum(amount), 0) from refund where order_id = :o and status = 'PENDING'")
                .param("o", order.id()).query(Long.class).single();
        if (order.refunded() + inFlight + amount > order.amount()) {
            throw ApiException.conflict("REFUND_EXCEEDS", "退款总额不能超过实付金额");
        }
        var now = times.nowUtc();
        String refundNo = Codes.next('F', now);
        store.db.sql("insert into refund (refund_no, order_id, amount, reason, status, created_at) values (:n, :o, :a, :r, 'PENDING', :t)")
                .param("n", refundNo).param("o", order.id()).param("a", amount).param("r", reason.name()).param("t", now).update();

        PaymentChannel ch = channel.getIfAvailable();
        boolean ok = ch != null && ch.refund(order, refundNo, amount);
        if (!ok) {
            // 退款失败保留记录转人工，不自动重扣
            store.db.sql("update refund set status = 'FAILED' where refund_no = :n").param("n", refundNo).update();
            store.db.sql("update payment_order set escalated = true, updated_at = :t where id = :id")
                    .param("t", now).param("id", order.id()).update();
            log.warn("退款失败，转人工处理：订单 {} 退款单 {}", orderNo, refundNo);
            return 0;
        }
        store.db.sql("update refund set status = 'SUCCEEDED', done_at = :t where refund_no = :n").param("t", now).param("n", refundNo).update();
        store.db.sql("update payment_order set refunded = refunded + :a, updated_at = :t where id = :id")
                .param("a", amount).param("t", now).param("id", order.id()).update();
        var booking = store.booking(order.bookingId()).orElseThrow();
        notifications.send(order.userId(), "REFUND_DONE", Map.of("code", booking.code(), "amount", String.valueOf(amount)),
                "/talk/bookings/" + booking.code(), true);
        return amount;
    }
}
