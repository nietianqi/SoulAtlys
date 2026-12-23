package com.soulatlys.unlock;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Codes;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.talk.PaymentChannel;
import com.soulatlys.talk.PaymentChannel.RefundState;
import com.soulatlys.talk.PaymentChannel.State;
import com.soulatlys.talk.StripeChannel;
import com.soulatlys.talk.TalkStore;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 单次付费：下单、查账、发放、退款。收款渠道和预约共用，但没有时段要保留，所以单独记账。
 * 以查单结果为准，通知只当提醒；渠道的请求都在数据库事务之外。同一订单只发放一次。
 * 7 天内没用过的可以自己申请全额退款；重复买到同一份报告自动退；其余由财务处理。
 */
@Service
public class UnlockOrders {

    private static final Logger log = LoggerFactory.getLogger(UnlockOrders.class);

    static final Duration REFUND_WITHIN = Duration.ofDays(7);
    /** 收款页最长开 31 分钟，过了就查最后结果并关掉 */
    private static final Duration PAGE_OPEN = Duration.ofMinutes(32);
    private static final Duration NO_PAGE_AFTER = Duration.ofMinutes(2);
    private static final Duration RETRY_AFTER = Duration.ofMinutes(5);
    /** 单子前缀：U 单次付费，V 它的退款 */
    public static final char ORDER = 'U', REFUND = 'V';

    public record Paid(String orderNo, String next) {}

    /** refund：PENDING 退款中，DONE 已退，FAILED 转人工。refundable 表示现在可以自己申请退款 */
    public record Order(String orderNo, Item item, String target, int amount, String status, String refund, boolean refundable,
                        String createdAt, String paidAt) {}

    record Row(long id, String orderNo, long userId, Item item, String target, int amount, String status, String channel, String channelRef,
               String channelPay, int paidAmount, String issue, String refundNo, String refundState, String refundRef, int refundTries,
               int refundRound, LocalDateTime refundTriedAt, LocalDateTime createdAt, LocalDateTime paidAt) {}

    /** 财务对账：某月某一项的实收、已退和广告次数 */
    public record Total(String period, Item item, String channel, long orders, long paid, long refunded) {}

    public record Views(String period, Item item, String provider, long started, long done) {}

    public record Issue(String orderNo, Item item, int amount, int paidAmount, String status, String channel, String issue, String refund, String createdAt) {}

    public record Desk(List<Total> totals, List<Views> views, List<Issue> issues) {}

    private static final String COLUMNS = """
            id, order_no, user_id, item, target, amount, status, channel, channel_ref, channel_pay, paid_amount, issue, refund_no,
            refund_state, refund_ref, refund_tries, refund_round, refund_tried_at, created_at, paid_at""";

    private final JdbcClient db;
    private final Times times;
    private final Unlocks unlocks;
    private final UnlockSettings settings;
    private final Membership membership;
    private final Sales sales;
    private final TransactionTemplate tx;
    private final boolean jobs;

    public UnlockOrders(JdbcClient db, Times times, Unlocks unlocks, UnlockSettings settings, Membership membership, Sales sales,
                        PlatformTransactionManager manager, AppProperties app, @Value("${app.jobs:true}") boolean jobs) {
        this.db = db;
        this.times = times;
        this.unlocks = unlocks;
        this.settings = settings;
        this.membership = membership;
        this.sales = sales;
        this.tx = new TransactionTemplate(manager);
        this.tx.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
        this.jobs = jobs && app.stage() >= 4;
    }

    // ---------- 付款 ----------

    public Paid pay(Viewer viewer, Item item, String wanted, Lang lang) {
        unlocks.requireOpen();
        long u = viewer.requireUser();
        String target = Unlocks.key(item, wanted);
        if (!sales.open(item)) throw ApiException.conflict("SALES_CLOSED", "暂未开放购买");
        var ch = sales.channel();
        // 没付完的旧单接着付，不另开一笔
        var open = waiting(u, item, target);
        if (open != null) {
            boolean usable = ch.name().equals(open.channel()) && open.amount() == settings.priceOf(item);
            if (ch.local()) {
                if (usable) return new Paid(open.orderNo(), sandbox(open.orderNo()));
                close(open.orderNo());
            } else {
                var look = settle(open.orderNo(), !usable);
                if (look == State.PAID || look == State.PROCESSING) return new Paid(open.orderNo(), page(open.orderNo()));
                if (look == State.OPEN && usable) return new Paid(open.orderNo(), ch.look(channelRow(row(open.orderNo()))).next());
            }
        }
        var now = times.nowUtc();
        String no = tx.execute(s -> {
            membership.lock(u);
            var o = unlocks.offer(viewer, item, target);
            if (o.pay() == null) throw ApiException.conflict("UNLOCK_NOT_NEEDED", "现在不用付费，请刷新页面");
            if (waiting(u, item, target) != null) throw ApiException.conflict("PAYMENT_PENDING", "付款还在确认中，不会重复扣款");
            String fresh = Codes.next(ORDER, now);
            db.sql("""
                            insert into unlock_order (order_no, user_id, item, target, amount, status, channel, created_at, updated_at)
                            values (:n, :u, :i, :t, :a, 'WAITING', :c, :now, :now)""")
                    .param("n", fresh).param("u", u).param("i", item.name()).param("t", target).param("a", o.pay().amount())
                    .param("c", ch.name()).param("now", now).update();
            return fresh;
        });
        PaymentChannel.Started started;
        try {
            started = ch.start(new PaymentChannel.Sale(no, settings.priceOf(item), item.title(lang), "/" + lang.tag() + page(no), lang, now, false));
        } catch (RuntimeException e) {
            log.warn("订单 {} 的付款页面没有打开：{}", no, e.toString());
            close(no);
            throw StripeChannel.startFailed();
        }
        if (db.sql("update unlock_order set channel_ref = :r where order_no = :n and status = 'WAITING'")
                .param("r", started.ref()).param("n", no).update() == 0) throw StripeChannel.startFailed();
        return new Paid(no, ch.local() ? sandbox(no) : started.next());
    }

    private static String page(String no) {
        return "/unlock?order=" + no;
    }

    private static String sandbox(String no) {
        return "/talk/pay/sandbox?order=" + no;
    }

    private Row waiting(long u, Item item, String target) {
        return db.sql("select " + COLUMNS + " from unlock_order where user_id = :u and item = :i and target = :t and status = 'WAITING' order by id desc limit 1")
                .param("u", u).param("i", item.name()).param("t", target).query(Row.class).optional().orElse(null);
    }

    private Row row(String no) {
        return db.sql("select " + COLUMNS + " from unlock_order where order_no = :n").param("n", no).query(Row.class).optional()
                .orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "找不到这个订单"));
    }

    private Row own(long u, String no) {
        var r = row(no);
        if (r.userId() != u) throw ApiException.notFound("ORDER_NOT_FOUND", "找不到这个订单");
        return r;
    }

    private static TalkStore.OrderRow channelRow(Row r) {
        return new TalkStore.OrderRow(r.id(), r.orderNo(), r.userId(), 0, r.amount(), "JPY", "CARD", r.status(), 0, false, r.createdAt(), r.paidAt(),
                r.channel(), r.channelRef(), r.channelPay(), false);
    }

    /** 用户回到结果页时查一次 */
    public Order check(Viewer viewer, String no) {
        long u = viewer.requireUser();
        own(u, no);
        settle(no, false);
        return dto(own(u, no));
    }

    /** 渠道通知某一单有变化。不相信通知内容，只去查单 */
    public void changed(String no) {
        if (db.sql("select count(*) from unlock_order where order_no = :n").param("n", no).query(Long.class).single() > 0) settle(no, false);
    }

    /** 查单并登记结果。模拟渠道没有可查的，由开发接口登记 */
    private State settle(String no, boolean shut) {
        var r = row(no);
        var ch = sales.channel();
        if (!"WAITING".equals(r.status())) return "PAID".equals(r.status()) ? State.PAID : State.CLOSED;
        if (ch == null || ch.local() || !ch.name().equals(r.channel())) return State.UNKNOWN;
        if (r.channelRef() == null) {
            if (r.createdAt().isAfter(times.nowUtc().minus(NO_PAGE_AFTER))) return State.UNKNOWN;
            close(no);
            return State.CLOSED;
        }
        var look = shut ? ch.close(channelRow(r)) : ch.look(channelRow(r));
        if (look.state() == State.PAID) paid(no, look.amount(), look.currency(), look.payRef());
        else if (look.state() == State.CLOSED) close(no);
        return look.state();
    }

    void close(String no) {
        db.sql("update unlock_order set status = 'CLOSED', updated_at = :t where order_no = :n and status = 'WAITING'")
                .param("t", times.nowUtc()).param("n", no).update();
    }

    /** 登记到账并发放。同一单只处理一次 */
    void paid(String no, int amount, String currency, String payRef) {
        String refund = tx.execute(s -> {
            boolean active = hold(row(no).userId());
            var r = locked(no);
            if (!"WAITING".equals(r.status())) return null;
            var now = times.nowUtc();
            boolean exact = amount == r.amount() && "JPY".equals(currency);
            db.sql("""
                            update unlock_order set status = :s, issue = :i, channel_pay = :p, paid_amount = :a, paid_at = :t, updated_at = :t where id = :id""")
                    .param("s", exact ? "PAID" : "REVIEW").param("i", exact ? null : "MISMATCH").param("p", payRef).param("a", Math.max(0, amount))
                    .param("t", now).param("id", r.id()).update();
            if (!exact) {
                log.error("单次付费的实收和订单不符，暂停发放：订单 {}，实收 {} {}", no, amount, currency);
                return null;
            }
            boolean owned = r.item() == Item.REPORT && db.sql("""
                            select count(*) from unlock_grant where user_id = :u and item = 'REPORT' and target = :t and via = 'PAID' and revoked = false""")
                    .param("u", r.userId()).param("t", r.target()).query(Long.class).single() > 0;
            // 账号已注销，或者这份报告已经买过：不发放，原路退回
            if (!active || owned) return ask(r);
            unlocks.grant(r.userId(), r.item(), r.target(), "PAID", r.item().uses, r.item() == Item.REPORT ? null : now.plus(Unlocks.PAID_FOR), r.id(), null);
            return null;
        });
        if (refund != null) submit(refund);
    }

    /** 和解锁、使用相同的锁顺序：先用户后订单。返回账号是否还在用 */
    private boolean hold(long u) {
        return "ACTIVE".equals(db.sql("select status from app_user where id = :u for update").param("u", u).query(String.class).single());
    }

    private Row locked(String no) {
        return db.sql("select " + COLUMNS + " from unlock_order where order_no = :n for update").param("n", no).query(Row.class).single();
    }

    // ---------- 我的单次购买 ----------

    public List<Order> mine(Viewer viewer) {
        unlocks.requireOpen();
        return db.sql("select " + COLUMNS + " from unlock_order where user_id = :u and status in ('PAID', 'REVIEW') order by id desc limit 100")
                .param("u", viewer.requireUser()).query(Row.class).list().stream().map(this::dto).toList();
    }

    private Order dto(Row r) {
        return new Order(r.orderNo(), r.item(), r.target(), r.amount(), r.status(), r.refundState(), refundable(r), Times.iso(r.createdAt()), Times.iso(r.paidAt()));
    }

    private boolean refundable(Row r) {
        if (!"PAID".equals(r.status()) || r.refundState() != null || r.issue() != null || r.paidAt().plus(REFUND_WITHIN).isBefore(times.nowUtc())) return false;
        return db.sql("select id, used from unlock_grant where order_id = :o and revoked = false").param("o", r.id()).query(Use.class).optional()
                .map(g -> g.used() == 0 && (r.item() != Item.READING || membership.spent(g.id()) == 0)).orElse(false);
    }

    private record Use(long id, int used) {}

    // ---------- 退款 ----------

    /** 用户自己退：7 天内而且一次都没用过，全额退 */
    public Order refund(Viewer viewer, String no) {
        long u = viewer.requireUser();
        own(u, no);
        tx.executeWithoutResult(s -> {
            membership.lock(u);
            var r = locked(no);
            if (!refundable(r)) throw ApiException.conflict("REFUND_CLOSED", "已经用过或超过 7 天，不能自己退款");
            ask(r);
        });
        submit(no);
        return dto(own(u, no));
    }

    /** 收回权益并登记退款，要在事务里 */
    private String ask(Row r) {
        var now = times.nowUtc();
        db.sql("update unlock_grant set revoked = true where order_id = :o").param("o", r.id()).update();
        db.sql("update unlock_order set refund_no = :f, refund_state = 'PENDING', updated_at = :t where id = :id and refund_state is null")
                .param("f", Codes.next(REFUND, now)).param("t", now).param("id", r.id()).update();
        return r.orderNo();
    }

    /** 向渠道提交或查询一笔在途退款。同一时间只有一处能提交，没有回应就稍后再试 */
    void submit(String no) {
        var ch = sales.channel();
        if (ch == null || !ch.name().equals(row(no).channel())) return;
        var now = times.nowUtc();
        if (db.sql("""
                        update unlock_order set refund_tries = refund_tries + 1, refund_tried_at = :now
                        where order_no = :n and refund_state = 'PENDING' and (refund_tried_at is null or refund_tried_at <= :t)""")
                .param("now", now).param("n", no).param("t", now.minus(RETRY_AFTER)).update() == 0) return;
        try {
            askChannel(ch, no);
        } catch (RuntimeException e) {
            log.warn("单次付费的退款 {} 暂时没有提交成功，稍后再试：{}", no, e.toString());
        }
    }

    /** 渠道通知某笔退款有变化 */
    public void refundChanged(String refundNo) {
        var ch = sales.channel();
        var no = db.sql("select order_no from unlock_order where refund_no = :f and refund_ref is not null").param("f", refundNo)
                .query(String.class).optional().orElse(null);
        if (ch != null && no != null && ch.name().equals(row(no).channel())) askChannel(ch, no);
    }

    private void askChannel(PaymentChannel ch, String no) {
        var r = row(no);
        var look = ch.refund(channelRow(r), new TalkStore.RefundRow(r.id(), r.refundNo(), r.id(), r.paidAmount(), "UNLOCK", r.refundState(), r.createdAt(),
                null, r.refundRef(), r.refundTries(), r.refundTriedAt(), r.refundRound(), false));
        // 查询期间财务可能已重开这笔退款，旧的结果不能写进新的一轮
        String where = " where id = :id and refund_round = :g and refund_state in ('PENDING', 'DONE')";
        if (look.ref() != null) db.sql("update unlock_order set refund_ref = :r" + where).param("r", look.ref()).param("id", r.id()).param("g", r.refundRound()).update();
        if (look.state() == RefundState.SUCCEEDED) {
            db.sql("update unlock_order set refund_state = 'DONE', updated_at = :t" + where).param("t", times.nowUtc()).param("id", r.id()).param("g", r.refundRound()).update();
        } else if (look.state() == RefundState.FAILED) {
            log.error("单次付费的退款失败，转人工处理：订单 {}", no);
            db.sql("update unlock_order set refund_state = 'FAILED', issue = 'REFUND', alerted = false, updated_at = :t" + where)
                    .param("t", times.nowUtc()).param("id", r.id()).param("g", r.refundRound()).update();
        }
    }

    /** 持卡人向银行提出争议：收回权益，转财务 */
    public void disputed(String payRef) {
        if (payRef.isBlank()) return;
        tx.executeWithoutResult(s -> db.sql("select id from unlock_order where channel_pay = :p for update").param("p", payRef).query(Long.class).optional()
                .ifPresent(id -> {
                    db.sql("update unlock_grant set revoked = true where order_id = :id").param("id", id).update();
                    db.sql("update unlock_order set issue = 'DISPUTE', alerted = false, updated_at = :t where id = :id").param("t", times.nowUtc()).param("id", id).update();
                }));
    }

    // ---------- 定时查账 ----------

    @Scheduled(scheduler = "paymentScheduler", fixedDelay = 60_000, initialDelay = 40_000)
    void scheduled() {
        if (jobs) tick();
    }

    public void tick() {
        var ch = sales.channel();
        if (ch == null) return;
        var now = times.nowUtc();
        var due = db.sql("""
                        select order_no from unlock_order where status = 'WAITING' and channel = :c
                          and (created_at <= :late or (channel_ref is null and created_at <= :lost)) order by id limit 100""")
                .param("c", ch.name()).param("late", now.minus(PAGE_OPEN)).param("lost", now.minus(ch.local() ? PAGE_OPEN : NO_PAGE_AFTER))
                .query(String.class).list();
        for (String no : due) {
            try {
                if (ch.local()) close(no);
                else settle(no, true);
            } catch (RuntimeException e) {
                log.warn("单次付费的订单 {} 暂时查不到结果，稍后再查：{}", no, e.toString());
            }
        }
        db.sql("""
                        select order_no from unlock_order where refund_state = 'PENDING' and channel = :c
                          and (refund_tried_at is null or refund_tried_at <= :t) order by id limit 50""")
                .param("c", ch.name()).param("t", now.minus(RETRY_AFTER)).query(String.class).list().forEach(this::submit);
    }

    /** 注销前关掉还没付的收款页，免得注销后又扣款 */
    public void release(long u) {
        var ch = sales.channel();
        for (String no : db.sql("select order_no from unlock_order where user_id = :u and status = 'WAITING'").param("u", u).query(String.class).list()) {
            if (ch == null || ch.local()) close(no);
            else settle(no, true);
        }
    }

    // ---------- 财务 ----------

    public Desk desk() {
        LocalDate first = times.today().withDayOfMonth(1);
        var totals = new java.util.ArrayList<Total>();
        var views = new java.util.ArrayList<Views>();
        for (var month : List.of(first, first.minusMonths(1))) {
            String name = month.toString().substring(0, 7);
            var from = Times.tokyoStartUtc(month);
            var to = Times.tokyoStartUtc(month.plusMonths(1));
            totals.addAll(db.sql("""
                            select :m as period, item, channel, count(*) as orders, sum(paid_amount) as paid,
                                   sum(case when refund_state = 'DONE' then paid_amount else 0 end) as refunded
                            from unlock_order where paid_at >= :from and paid_at < :to group by item, channel order by item, channel""")
                    .param("m", name).param("from", from).param("to", to).query(Total.class).list());
            views.addAll(db.sql("""
                            select :m as period, item, provider, count(*) as started, sum(case when done_at is null then 0 else 1 end) as done
                            from ad_view where started_at >= :from and started_at < :to group by item, provider order by item, provider""")
                    .param("m", name).param("from", from).param("to", to).query(Views.class).list());
        }
        var issues = db.sql("select " + COLUMNS + " from unlock_order where issue is not null or refund_state in ('PENDING', 'FAILED') order by id limit 200")
                .query(Row.class).list().stream()
                .map(r -> new Issue(r.orderNo(), r.item(), r.amount(), r.paidAmount(), r.status(), r.channel(), r.issue(), r.refundState(), Times.iso(r.createdAt())))
                .toList();
        return new Desk(totals, views, issues);
    }

    /**
     * 财务处理一单：REFUND 全额退（投诉、金额不符），RETRY 重试失败的退款，OFFLINE 已在线下退完，RESOLVED 问题已处理好。
     * 都要写依据，不能处理自己的订单。
     */
    public void decide(long actor, String no, String action, String note) {
        tx.executeWithoutResult(s -> {
            hold(row(no).userId());
            var r = locked(no);
            if (r.userId() == actor) throw stale();
            boolean failed = "FAILED".equals(r.refundState());
            switch (Objects.requireNonNullElse(action, "")) {
                case "REFUND" -> {
                    if (r.refundState() != null || r.paidAmount() <= 0 || "DISPUTE".equals(r.issue())) throw stale();
                    ask(r);
                }
                case "RETRY" -> {
                    if (!failed) throw stale();
                    db.sql("update unlock_order set refund_state = 'PENDING', refund_round = refund_round + 1, refund_tries = 0, refund_tried_at = null, refund_ref = null where id = :id")
                            .param("id", r.id()).update();
                }
                case "OFFLINE" -> {
                    if (!failed) throw stale();
                    db.sql("update unlock_order set refund_state = 'DONE', refund_round = refund_round + 1 where id = :id").param("id", r.id()).update();
                }
                case "RESOLVED" -> {
                    // 退款还没有结果，或者金额不符还没退，都不能算处理好
                    if (r.issue() == null || failed || "PENDING".equals(r.refundState()) || ("MISMATCH".equals(r.issue()) && r.refundState() == null)) throw stale();
                    db.sql("update unlock_order set issue = null where id = :id").param("id", r.id()).update();
                }
                default -> throw stale();
            }
            db.sql("update unlock_order set handled_by = :u, handled_note = :n, updated_at = :t where id = :id")
                    .param("u", actor).param("n", action + "：" + note).param("t", times.nowUtc()).param("id", r.id()).update();
        });
        submit(no);
    }

    private static ApiException stale() {
        return ApiException.conflict("STALE", "数据已更新，请刷新后重新核对");
    }

    /** 开发用：模拟渠道的付款结果 */
    void mock(String no, boolean success, Integer amount) {
        var r = row(no);
        if (success) paid(no, amount == null ? r.amount() : amount, "JPY", null);
        else close(no);
    }
}
