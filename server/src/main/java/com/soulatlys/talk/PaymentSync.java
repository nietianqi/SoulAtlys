package com.soulatlys.talk;

import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.common.Times;
import com.soulatlys.talk.PaymentChannel.State;
import com.soulatlys.talk.PaymentService.Notice;
import com.soulatlys.talk.PaymentService.Result;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 和真实支付渠道对账：查单、在时段保留到期前关掉收款页、重试在途退款。模拟渠道不需要这些。
 * 收款页提前 1 分钟关：关之前已经付好的能赶在到期前确认，之后就付不进来，不会收了钱又要退。
 */
@Component
public class PaymentSync {

    private static final Logger log = LoggerFactory.getLogger(PaymentSync.class);

    static final Duration CLOSE_BEFORE = Duration.ofMinutes(1);
    /** 登记后这么久还没有收款页编号，说明当时没开成，用户没见过收款页 */
    private static final Duration NO_PAGE_AFTER = Duration.ofMinutes(2);

    private record Due(String orderNo) {}

    private final TalkStore store;
    private final Times times;
    private final ObjectProvider<PaymentChannel> channel;
    private final PaymentService payments;
    private final RefundService refunds;
    private final boolean enabled;

    public PaymentSync(TalkStore store, Times times, ObjectProvider<PaymentChannel> channel, PaymentService payments, RefundService refunds,
                       AppProperties props, @Value("${app.jobs:true}") boolean jobs) {
        this.store = store;
        this.times = times;
        this.channel = channel;
        this.payments = payments;
        this.refunds = refunds;
        this.enabled = jobs && props.stage() >= 2;
    }

    @Scheduled(scheduler = "paymentScheduler", fixedDelay = 20_000, initialDelay = 15_000)
    void scheduled() {
        if (enabled) tick();
    }

    public void tick() {
        var ch = channel.getIfAvailable();
        if (ch == null || ch.local()) return;
        var now = times.nowUtc();
        var due = store.db.sql("""
                        select o.order_no from payment_order o join booking b on b.id = o.booking_id
                        where o.status = 'CONFIRMING' and o.channel = :c
                          and (b.lock_until <= :close or (o.channel_ref is null and o.created_at <= :lost)) order by o.id limit 100""")
                .param("c", ch.name()).param("close", now.plus(CLOSE_BEFORE)).param("lost", now.minus(NO_PAGE_AFTER)).query(Due.class).list();
        for (var d : due) {
            try {
                settle(ch, d.orderNo(), true);
            } catch (RuntimeException e) {
                log.warn("订单 {} 暂时查不到结果，稍后再查：{}", d.orderNo(), e.toString());
            }
        }
        refunds.retryDue();
    }

    /** 查一次付款结果并登记。已经有结果的不再查 */
    public PaymentChannel.Look check(String orderNo) {
        var ch = channel.getIfAvailable();
        return ch == null || ch.local() ? new PaymentChannel.Look(State.UNKNOWN, null, 0, null, null) : settle(ch, orderNo, false);
    }

    /** 只有财务主动复查时才核对渠道后台已完成的异常全退，绝不重复发起退款。 */
    public void reconcile(String orderNo) {
        var ch = channel.getIfAvailable();
        var order = store.order(orderNo).orElseThrow(ProviderApplications::stale);
        if (ch == null || ch.local() || !ch.name().equals(order.channel()) || !order.escalated()
                || order.disputed() || !"CONFIRMING".equals(order.status())) throw ProviderApplications.stale();
        var look = settle(ch, orderNo, false);
        if (look.state() == State.PAID && (look.amount() != order.amount() || !"JPY".equals(look.currency()))
                && ch.fullyRefunded(look)) {
            payments.onNotice(new Notice("look-" + orderNo + "-returned", orderNo, Result.FAILED,
                    order.amount(), "JPY", null, true));
        }
    }

    private PaymentChannel.Look settle(PaymentChannel ch, String orderNo, boolean close) {
        var order = store.order(orderNo).orElse(null);
        if (order == null || !ch.name().equals(order.channel()) || !"CONFIRMING".equals(order.status())) {
            return new PaymentChannel.Look(State.UNKNOWN, null, 0, null, null);
        }
        PaymentChannel.Look look;
        if (order.channelRef() != null) look = close ? ch.close(order) : ch.look(order);
        else if (!order.createdAt().isAfter(times.nowUtc().minus(NO_PAGE_AFTER))) look = new PaymentChannel.Look(State.CLOSED, null, 0, null, null);
        else return new PaymentChannel.Look(State.UNKNOWN, null, 0, null, null);
        if (look.state() == State.PAID) {
            payments.onNotice(new Notice("look-" + orderNo + "-paid-" + look.amount() + "-" + look.currency(), orderNo, Result.SUCCEEDED, look.amount(), look.currency(), look.payRef(), false));
        } else if (look.state() == State.CLOSED) {
            payments.onNotice(new Notice("look-" + orderNo + "-closed", orderNo, Result.FAILED, order.amount(), "JPY", null, true));
        }
        return look;
    }
}
