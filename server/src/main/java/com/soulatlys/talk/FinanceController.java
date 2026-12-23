package com.soulatlys.talk;

import static com.soulatlys.talk.ProviderApplications.stale;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.*;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.unlock.UnlockOrders;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ops/finance")
@Transactional(isolation = Isolation.READ_COMMITTED)
public class FinanceController {
    record Line(String code, long providerId, String name, String period, String settlement, int amount,
                String orderNo, String orderStatus, String channel, boolean disputed, boolean escalated, String refundNo,
                Integer refundAmount, String refundStatus, Integer generation) {}
    record Payout(long id, long providerId, String name, String period, int sessions, int amount,
                  LocalDate paidOn, String note, boolean cancelled, String cancelNote) {}
    record Entry(String code, String action, String note, long actorId, String referenceNo) {}
    record Desk(List<Line> lines, List<Payout> payouts, List<Entry> log) {}
    record Transfer(List<String> codes, long providerId, String period, int amount, LocalDate paidOn, String note) {}
    record Decision(String action, String orderNo, String refundNo, Integer generation, String note) {}
    record VoidRequest(String note) {}

    private final TalkStore store;
    private final ProviderApplications access;
    private final Times times;
    private final RefundService refunds;
    private final NotificationService notifications;
    private final ObjectProvider<PaymentChannel> channels;
    private final PaymentSync sync;
    private final UnlockOrders unlocks;

    FinanceController(TalkStore store, ProviderApplications access, Times times, RefundService refunds, NotificationService notifications,
                      ObjectProvider<PaymentChannel> channels, PaymentSync sync, UnlockOrders unlocks) {
        this.unlocks = unlocks;
        this.sync = sync;
        this.channels = channels;
        this.store = store;
        this.access = access;
        this.times = times;
        this.refunds = refunds;
        this.notifications = notifications;
    }

    @Value("${app.jobs:true}")
    private boolean jobs;
    @Value("${app.stage:1}")
    private int stage;

    @Scheduled(fixedDelay=60000, initialDelay=30000)
    public void notifyFinance() {
        if (!jobs || stage < 2) return;
        var staff = store.db.sql("select id from app_user where status='ACTIVE' and concat(',',roles,',') like '%,FINANCE,%'")
                .query(Long.class).list();
        if (staff.isEmpty()) return;
        var ids = store.db.sql("select id from payment_order where escalated=true and finance_alerted=false order by id limit 100")
                .query(Long.class).list();
        int n = 0;
        for (long id : ids) n += store.db.sql("update payment_order set finance_alerted=true where id=:id and escalated=true and finance_alerted=false")
                .param("id",id).update();
        n += store.db.sql("update unlock_order set alerted=true where issue is not null and alerted=false").update();
        if (n>0) for (long id : staff) notifications.send(id,"FINANCE_ALERT",Map.of(),"/ops",true);
    }

    private long actor(Viewer viewer) { return access.staff(viewer, "FINANCE"); }

    static String period(TalkStore.BookingRow b) {
        var date = Times.tokyoDate(b.startsAt());
        return "%d-%02d-%s".formatted(date.getYear(),date.getMonthValue(),date.getDayOfMonth()<=15?"H1":"H2");
    }

    @GetMapping
    public Desk desk(Viewer viewer) {
        actor(viewer);
        var lines = new ArrayList<Line>();
        var channel = channels.getIfAvailable();
        var ids = store.db.sql("""
                select b.id from booking b where (b.status='COMPLETED' and (b.settlement in ('FROZEN','REFUNDING') or (b.settlement='READY' and b.provider_amount>0)))
                or exists(select 1 from payment_order o where o.booking_id=b.id and o.escalated=true)
                or exists(select 1 from payment_order o join refund r on r.order_id=o.id
                          where o.booking_id=b.id and r.status in ('PENDING','FAILED')) order by b.id
                """).query(Long.class).list();
        for (long id : ids) {
            var b = store.booking(id).orElseThrow();
            var provider = store.requireProvider(b.providerId());
            var orders = orders(id);
            for (var o : orders) {
                var issues = store.refundsOfOrder(o.id()).stream().filter(r -> !"SUCCEEDED".equals(r.status())).toList();
                for (var r : issues) lines.add(line(b, provider, o, r));
                // 保留异常供对账，仅当前渠道的正常订单可进入待打款列表。
                boolean current = channel != null && channel.name().equals(o.channel());
                if (issues.isEmpty() && (o.escalated() || (o.id()==orders.getFirst().id()
                        && (current || !"READY".equals(b.settlement()))))) lines.add(line(b, provider, o, null));
            }
            if (orders.isEmpty()) lines.add(line(b, provider, null, null));
        }
        var payouts = store.db.sql("""
                select a.id,a.provider_id,p.name,a.period,a.sessions,a.amount,a.paid_on,a.note,
                       (a.cancelled_at is not null) as cancelled,a.cancel_note
                from payout a join provider p on a.provider_id=p.id order by a.id desc limit 200
                """).query(Payout.class).list();
        var log = store.db.sql("""
                select b.code,m.action,m.note,m.actor_id,m.reference_no from money_log m
                join booking b on b.id=m.booking_id order by m.id desc limit 100
                """).query(Entry.class).list();
        return new Desk(lines,payouts,log);
    }

    /** 单次付费和看广告：两个月的合计，以及要处理的单子 */
    @GetMapping("/unlocks")
    public UnlockOrders.Desk unlockDesk(Viewer viewer) {
        actor(viewer);
        return unlocks.desk();
    }

    @PostMapping("/unlocks/{no}")
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public void unlockDecide(Viewer viewer, @PathVariable String no, @RequestBody Decision d) {
        unlocks.decide(actor(viewer), no, d.action(), note(d.note()));
    }

    private Line line(TalkStore.BookingRow b, TalkStore.ProviderRow p, TalkStore.OrderRow o, TalkStore.RefundRow r) {
        return new Line(b.code(),p.id(),p.name(),period(b),b.settlement(),Objects.requireNonNullElse(b.providerAmount(),0),
                o==null?null:o.orderNo(),o==null?null:o.status(),o==null?null:o.channel(),o!=null && o.disputed(),o!=null && o.escalated(),
                r==null?null:r.refundNo(),r==null?null:r.amount(),r==null?null:r.status(),r==null?null:r.generation());
    }

    private List<TalkStore.OrderRow> orders(long booking) {
        return store.db.sql("select * from payment_order where booking_id=:id order by id desc")
                .param("id",booking).query(TalkStore.OrderRow.class).list();
    }

    private static String note(String s) {
        if (s==null || s.isBlank() || s.length()>200) throw ApiException.badRequest("NOTE_REQUIRED","请填写凭证或处理依据");
        return s.strip();
    }

    private void audit(long id, String action, String reference, String reason, long actor) {
        store.db.sql("""
                insert into money_log(booking_id,action,reference_no,note,actor_id,created_at) values(:id,:a,:r,:n,:u,:t)
                """).param("id",id).param("a",action).param("r",reference).param("n",note(reason))
                .param("u",actor).param("t",times.nowUtc()).update();
    }

    private void independent(TalkStore.BookingRow b, long actor) {
        if (b.userId()==actor || Objects.equals(store.requireProvider(b.providerId()).userId(),actor)) throw stale();
    }

    private TalkStore.OrderRow cleared(TalkStore.BookingRow b) {
        var orders = orders(b.id());
        if (orders.isEmpty() || !"PAID".equals(orders.getFirst().status())) throw stale();
        for (var o : orders) {
            if (o.escalated() || o.disputed() || "CONFIRMING".equals(o.status())
                    || store.refundsOfOrder(o.id()).stream().anyMatch(r -> !"SUCCEEDED".equals(r.status()))) throw stale();
        }
        return orders.getFirst();
    }

    /** 只登记已经完成的线下转账。同一期可分批，每单最多属于一笔有效转账。 */
    @PostMapping("/payouts")
    public long payout(Viewer viewer, @RequestBody Transfer transfer) {
        long actor = actor(viewer);
        var codes = transfer.codes();
        if (codes==null || codes.isEmpty() || codes.size()>500 || codes.stream().anyMatch(Objects::isNull)
                || new HashSet<>(codes).size()!=codes.size() || transfer.paidOn()==null || transfer.paidOn().isAfter(times.today())) throw stale();
        var ids = codes.stream().map(c -> store.requireBooking(c).id()).sorted().toList();
        var channel = channels.getIfAvailable();
        if (channel == null) throw stale();
        int amount = 0;
        for (long id : ids) {
            var b = store.lockBooking(id);
            independent(b,actor);
            if (!"COMPLETED".equals(b.status()) || !"READY".equals(b.settlement()) || b.providerId()!=transfer.providerId()
                    || !period(b).equals(transfer.period()) || transfer.paidOn().isBefore(Times.tokyoDate(b.startsAt()))) throw stale();
            var o = cleared(b);
            if (!channel.name().equals(o.channel())) throw stale();
            var split = ServiceRules.split(b.kindEnum(),o.amount(),o.refunded());
            if (split.provider()<=0 || !Objects.equals(b.providerAmount(),split.provider())) throw stale();
            amount = Math.addExact(amount,split.provider());
        }
        if (amount != transfer.amount()) throw stale();
        var key = new GeneratedKeyHolder();
        store.db.sql("""
                insert into payout(provider_id,period,sessions,amount,paid_on,note,created_by,created_at)
                values(:p,:period,:n,:amt,:d,:note,:u,:t)
                """).param("p",transfer.providerId()).param("period",transfer.period()).param("n",ids.size())
                .param("amt",amount).param("d",transfer.paidOn()).param("note",note(transfer.note()))
                .param("u",actor).param("t",times.nowUtc()).update(key,new String[]{"id"});
        long payout = Objects.requireNonNull(key.getKey()).longValue();
        for (long id : ids) {
            if (store.db.sql("update booking set settlement='PAID_OUT',payout_id=:p,updated_at=:t where id=:i and payout_id is null")
                    .param("p",payout).param("i",id).param("t",times.nowUtc()).update()!=1) throw stale();
            audit(id,"PAYOUT",String.valueOf(payout),transfer.note(),actor);
        }
        return payout;
    }

    @PostMapping("/payouts/{id}/void")
    public void cancel(Viewer viewer, @PathVariable long id, @RequestBody VoidRequest req) {
        long actor = actor(viewer);
        if (store.db.sql("update payout set cancelled_at=:t,cancelled_by=:u,cancel_note=:n where id=:id and cancelled_at is null")
                .param("t",times.nowUtc()).param("u",actor).param("n",note(req.note())).param("id",id).update()!=1) throw stale();
        var ids = store.db.sql("select id from booking where payout_id=:p order by id for update").param("p",id).query(Long.class).list();
        if (ids.isEmpty()) throw stale();
        for (long bid : ids) {
            var b = store.lockBooking(bid);
            independent(b,actor);
            boolean blocked = orders(bid).stream().anyMatch(o -> o.escalated() || o.disputed()
                    || store.refundsOfOrder(o.id()).stream().anyMatch(r -> !"SUCCEEDED".equals(r.status())));
            store.db.sql("update booking set payout_id=null,settlement=:s,updated_at=:t where id=:b")
                    .param("s",blocked?"FROZEN":"READY").param("t",times.nowUtc()).param("b",bid).update();
            audit(bid,"VOID",String.valueOf(id),req.note(),actor);
        }
    }

    @PostMapping("/bookings/{code}/recheck")
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public void recheck(Viewer viewer, @PathVariable String code, @RequestBody Decision d) {
        long actor = actor(viewer);
        var b = store.requireBooking(code);
        independent(b, actor);
        var o = store.order(d.orderNo()).orElseThrow(ProviderApplications::stale);
        if (o.bookingId()!=b.id() || !o.escalated() || !"CONFIRMING".equals(o.status()) || o.disputed()) throw stale();
        audit(b.id(), "RECHECK", o.orderNo(), d.note(), actor);
        sync.reconcile(o.orderNo());
    }

    @PostMapping("/bookings/{code}")
    public void decide(Viewer viewer, @PathVariable String code, @RequestBody Decision d) {
        long actor = actor(viewer);
        var b = store.lockBooking(store.requireBooking(code).id());
        independent(b,actor);
        var order = orders(b.id()).stream().filter(o -> o.orderNo().equals(d.orderNo())).findFirst().orElseThrow(ProviderApplications::stale);
        var o = store.lockOrder(order.orderNo());
        String action = d.action();
        if ("RETRY".equals(action) || "OFFLINE".equals(action)) {
            var r = store.refundsOfOrder(o.id()).stream().filter(x -> x.refundNo().equals(d.refundNo())).findFirst().orElseThrow(ProviderApplications::stale);
            if (!"FAILED".equals(r.status()) || !Objects.equals(d.generation(),r.generation()) || o.disputed()
                    || !"PAID".equals(o.status()) || o.refunded()+refunds.pending(o.id())+r.amount()>o.amount()) throw stale();
            audit(b.id(),action,r.refundNo(),d.note(),actor);
            if ("RETRY".equals(action)) {
                store.db.sql("""
                        update refund set generation=generation+1,tries=0,tried_at=null,channel_ref=null,status='PENDING' where id=:id
                        """).param("id",r.id()).update();
                refunds.afterCommit(r.refundNo());
            } else {
                store.db.sql("update refund set offline=true,status='SUCCEEDED',done_at=:t where id=:i")
                        .param("t",times.nowUtc()).param("i",r.id()).update();
                store.db.sql("update payment_order set refunded=refunded+:a,updated_at=:t where id=:i")
                        .param("a",r.amount()).param("t",times.nowUtc()).param("i",o.id()).update();
                notifications.send(b.userId(),"REFUND_DONE",Map.of("code",code,"amount",String.valueOf(r.amount())),"/talk/bookings/"+code,true);
            }
            return;
        }
        if ("DISPUTE_WON".equals(action)) {
            // 只在财务确认争议已胜诉、款项已恢复时清除此标记。仍有失败退款时须单独处理。
            if (!o.disputed()) throw stale();
            store.db.sql("update payment_order set disputed=false,updated_at=:t where id=:i")
                    .param("t",times.nowUtc()).param("i",o.id()).update();
        } else if ("RESOLVED".equals(action)) {
            if (!o.escalated() || o.disputed() || "CONFIRMING".equals(o.status())
                    || store.refundsOfOrder(o.id()).stream().anyMatch(r -> !"SUCCEEDED".equals(r.status()))) throw stale();
            store.db.sql("update payment_order set disputed=false,escalated=false,updated_at=:t where id=:i")
                    .param("t",times.nowUtc()).param("i",o.id()).update();
        } else if ("RELEASE".equals(action)) {
            if (!"COMPLETED".equals(b.status()) || !"FROZEN".equals(b.settlement()) || cleared(b).id()!=o.id()) throw stale();
            var split = ServiceRules.split(b.kindEnum(),o.amount(),o.refunded());
            store.db.sql("update booking set settlement='READY',provider_amount=:p,platform_amount=:f,updated_at=:t where id=:id")
                    .param("p",split.provider()).param("f",split.platform()).param("t",times.nowUtc()).param("id",b.id()).update();
        } else throw stale();
        audit(b.id(),action,o.orderNo(),d.note(),actor);
    }
}
