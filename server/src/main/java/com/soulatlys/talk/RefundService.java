package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Codes;
import com.soulatlys.common.Times;
import com.soulatlys.notify.NotificationService;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 退款（PRD F08 付款、续订与退款的判定）。提交前锁定订单；已成功加在途退款不得超过实付；
 * 同一订单同一原因只退一次（迟到付款、取消、未履约、缺席复核），重放请求不会重复退款。
 * 退款单先随业务一起登记，事务提交后才找渠道退：业务回滚就不会退，渠道没有回应就保持在途，由 {@link PaymentSync} 再试。
 */
@Service
public class RefundService {

    private static final Logger log = LoggerFactory.getLogger(RefundService.class);

    /** 刚试过的先等一会儿，避免两处同时向渠道提交同一笔 */
    private static final Duration RETRY_AFTER = Duration.ofMinutes(5);
    /** 这么久还没有结果就转人工，之后仍会继续试 */
    private static final Duration ESCALATE_AFTER = Duration.ofHours(24);

    public enum Reason { LATE_PAYMENT, CANCEL, SHORTFALL, PROVIDER_ABSENT, PROVIDER_CANCEL }

    private final TalkStore store;
    private final ObjectProvider<PaymentChannel> channel;
    private final NotificationService notifications;
    private final Times times;
    private final TransactionTemplate fresh;
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(500),
            Thread.ofPlatform().name("refund").daemon().factory());

    public RefundService(TalkStore store, ObjectProvider<PaymentChannel> channel, NotificationService notifications, Times times,
                         PlatformTransactionManager manager) {
        this.store = store;
        this.channel = channel;
        this.notifications = notifications;
        this.times = times;
        this.fresh = new TransactionTemplate(manager);
        this.fresh.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** 登记退款并返回受理的金额（同一原因已退过时返回 0）。真实渠道的结果稍后才有，到账金额以订单的 refunded 为准 */
    @Transactional
    public int refund(String orderNo, int amount, Reason reason) {
        if (amount <= 0) return 0;
        var order = store.lockOrder(orderNo);
        if (!"PAID".equals(order.status())) throw ApiException.conflict("ORDER_NOT_PAID", "订单未支付，不能退款");
        long sameReason = store.db.sql("select count(*) from refund where order_id = :o and reason = :r")
                .param("o", order.id()).param("r", reason.name()).query(Long.class).single();
        if (sameReason > 0) return 0;
        if (order.refunded() + pending(order.id()) + amount > order.amount()) {
            throw ApiException.conflict("REFUND_EXCEEDS", "退款总额不能超过实付金额");
        }
        var now = times.nowUtc();
        String refundNo = Codes.next('F', now);
        store.db.sql("insert into refund (refund_no, order_id, amount, reason, status, created_at) values (:n, :o, :a, :r, 'PENDING', :t)")
                .param("n", refundNo).param("o", order.id()).param("a", amount).param("r", reason.name()).param("t", now).update();

        PaymentChannel ch = channel.getIfAvailable();
        if (ch != null && ch.local() && ch.name().equals(order.channel())) {
            apply(refundNo, 0, ch.refund(order, store.refund(refundNo).orElseThrow()));
        } else {
            afterCommit(refundNo);
        }
        return amount;
    }

    void afterCommit(String refundNo) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        worker.execute(() -> submit(refundNo));
                    } catch (RejectedExecutionException e) {
                        log.warn("等待提交的退款太多，{} 由定时任务处理", refundNo);
                    }
                }
            });
    }

    /** 已登记、还没有结果的退款合计 */
    public int pending(long orderId) {
        return store.db.sql("select coalesce(sum(amount), 0) from refund where order_id = :o and status = 'PENDING'")
                .param("o", orderId).query(Integer.class).single();
    }

    /** 到了该试时间的在途退款，逐笔向渠道提交或查结果 */
    public void retryDue() {
        var now = times.nowUtc();
        store.db.sql("select refund_no from refund where status = 'PENDING' and (tried_at is null or tried_at <= :t) order by id limit 50")
                .param("t", now.minus(RETRY_AFTER)).query(String.class).list().forEach(this::submit);
        store.db.sql("""
                        update payment_order set escalated = true, finance_alerted = false, updated_at = :now where escalated = false
                          and id in (select order_id from refund where status = 'PENDING' and created_at <= :t)""")
                .param("now", now).param("t", now.minus(ESCALATE_AFTER)).update();
    }

    /** 向渠道提交一笔在途退款。不在事务里访问渠道；同一时间只有一处能提交 */
    void submit(String refundNo) {
        try {
            var ch = channel.getIfAvailable();
            if (ch == null) return;
            var now = times.nowUtc();
            int claimed = store.db.sql("""
                            update refund set tries = tries + 1, tried_at = :now
                            where refund_no = :n and status = 'PENDING' and (tried_at is null or tried_at <= :t)""")
                    .param("now", now).param("n", refundNo).param("t", now.minus(RETRY_AFTER)).update();
            if (claimed == 0) return;
            ask(ch, refundNo);
        } catch (RuntimeException e) {
            log.warn("退款 {} 暂时没有提交成功，稍后再试：{}", refundNo, e.toString());
        }
    }

    /** 渠道通知某笔退款有变化时再查一次。找不到这个退款单就不处理 */
    public void recheck(String refundNo) {
        var ch = channel.getIfAvailable();
        var r = store.refund(refundNo).orElse(null);
        // 还没拿到渠道编号的，正在由提交的那一处处理
        if (ch != null && r != null && r.channelRef() != null) ask(ch, refundNo);
    }

    private void ask(PaymentChannel ch, String refundNo) {
        var r = store.refund(refundNo).orElseThrow();
        var order = store.order(r.orderId()).orElseThrow();
        if (!ch.name().equals(order.channel()) || r.offline()) return;
        var look = ch.refund(order, r);
        fresh.executeWithoutResult(s -> apply(refundNo, r.generation(), look));
    }

    /** 登记渠道的结果。和付款、取消、结算一样先锁预约再锁订单 */
    private void apply(String refundNo, int generation, PaymentChannel.RefundLook look) {
        var ref = store.order(store.refund(refundNo).orElseThrow().orderId()).orElseThrow();
        var b = store.lockBooking(ref.bookingId());
        var order = store.lockOrder(ref.orderNo());
        var r = store.db.sql("select * from refund where refund_no = :n for update").param("n", refundNo)
                .query(TalkStore.RefundRow.class).single();
        if (r.offline() || r.generation() != generation || "FAILED".equals(r.status())) return;
        var now = times.nowUtc();
        if (look.ref() != null) store.db.sql("update refund set channel_ref = :c where id = :id").param("c", look.ref()).param("id", r.id()).update();
        switch (look.state()) {
            case PENDING -> {}
            case SUCCEEDED -> {
                if (!"PENDING".equals(r.status())) return;
                store.db.sql("update refund set status = 'SUCCEEDED', done_at = :t where id = :id").param("t", now).param("id", r.id()).update();
                store.db.sql("update payment_order set refunded = refunded + :a, updated_at = :t where id = :id")
                        .param("a", r.amount()).param("t", now).param("id", order.id()).update();
                notifications.send(order.userId(), "REFUND_DONE", Map.of("code", b.code(), "amount", String.valueOf(r.amount())),
                        "/talk/bookings/" + b.code(), true);
                if ("REFUNDING".equals(b.settlement()) && !order.disputed() && pending(order.id()) == 0
                        && store.latestOrder(b.id()).map(o -> o.id() == order.id()).orElse(false)) {
                    store.db.sql("update booking set settlement = :s, updated_at = :t where id = :id")
                            .param("s", b.crisis() && b.absentParty() == null ? "FROZEN" : "READY").param("t", now).param("id", b.id()).update();
                }
            }
            case FAILED -> {
                if ("FAILED".equals(r.status())) return;
                // 保留记录转人工，不自动重扣。退成功后又被银行退回的，也从已退金额里减掉
                if ("SUCCEEDED".equals(r.status())) {
                    store.db.sql("update payment_order set refunded = refunded - :a where id = :id").param("a", r.amount()).param("id", order.id()).update();
                }
                store.db.sql("update refund set status = 'FAILED', done_at = null where id = :id").param("id", r.id()).update();
                store.db.sql("update payment_order set escalated = true, finance_alerted = false, updated_at = :t where id = :id").param("t", now).param("id", order.id()).update();
                store.db.sql("""
                                update booking set settlement = 'FROZEN', provider_amount = 0, platform_amount = 0, updated_at = :t
                                where id = :id and settlement in ('REFUNDING', 'READY')""")
                        .param("t", now).param("id", b.id()).update();
                log.error("退款失败，转人工处理：订单 {} 退款单 {}", order.orderNo(), refundNo);
            }
        }
    }

    @PreDestroy
    void close() {
        worker.shutdown();
    }
}
