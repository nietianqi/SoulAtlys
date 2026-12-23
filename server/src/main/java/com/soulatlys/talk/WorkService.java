package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.talk.TalkStore.BookingRow;
import com.soulatlys.talk.TalkStore.ProviderRow;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 服务者工作台（PRD F11）：本人资料与可售状态、排班、预约与履约、结算明细。只能看到本人的预约，看不到同事订单和用户身份。
 * 资格申请与运营审核首版未做，服务者由运营在后台录入（开发环境见演示数据）。
 */
@Service
public class WorkService {

    public record Me(long id, String kind, String name, String status, boolean sellable, List<String> issues,
                     List<String> languages, List<String> modes, boolean certifiedReply, int minutes) {}

    public record WorkBooking(String code, String startsAt, String endsAt, String lang, String mode, String status,
                              String share, boolean canEnter, Integer effectiveMinutes) {}

    public record WorkSlot(long id, String startsAt, String endsAt, String status) {}

    public record SettlementLine(String code, String startsAt, int paid, int refunded, int base, int providerAmount,
                                 String settlement, String period) {}

    public record Settlements(List<SettlementLine> lines, int readyTotal, int frozenCount) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final ProviderService providers;

    public WorkService(TalkStore store, Times times, Features features, ProviderService providers) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.providers = providers;
    }

    public ProviderRow requireProvider(Viewer viewer) {
        features.requireServices();
        long userId = viewer.requireUser();
        return store.providerOfUser(userId).orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "NOT_PROVIDER", "只有服务者可以使用工作台"));
    }

    @Transactional(readOnly = true)
    public Me me(Viewer viewer) {
        var p = requireProvider(viewer);
        var today = times.today();
        List<String> issues = new ArrayList<>();
        if (!"ACTIVE".equals(p.status())) issues.add("PAUSED");
        if (p.kindEnum() == ServiceRules.Kind.COUNSELOR && p.expiresOn() != null && p.expiresOn().isBefore(today)) issues.add("QUALIFICATION_EXPIRED");
        if (p.kindEnum() == ServiceRules.Kind.LISTENER && (p.supervisionDue() == null || p.supervisionDue().isBefore(today))) issues.add("SUPERVISION_OVERDUE");
        return new Me(p.id(), p.kind(), p.name(), p.status(), p.sellable(today), issues, p.languageList(), p.modeList(),
                p.certifiedReply(), p.kindEnum().minutes);
    }

    /** 今天起的预约：会谈语言、方式和当次授权的分享（撤回即失效） */
    @Transactional(readOnly = true)
    public List<WorkBooking> bookings(Viewer viewer) {
        var p = requireProvider(viewer);
        var now = times.nowUtc();
        return store.bookingsOfProvider(p.id(), now.minusDays(1)).stream().map(b -> work(b, now)).toList();
    }

    private WorkBooking work(BookingRow b, LocalDateTime now) {
        return new WorkBooking(b.code(), Times.iso(b.startsAt()), Times.iso(b.endsAt()), b.lang(), b.mode(), b.status(),
                b.visibleShare(now), RoomService.canEnter(b, now), b.effectiveMinutes());
    }

    @Transactional(readOnly = true)
    public List<WorkSlot> slots(Viewer viewer) {
        var p = requireProvider(viewer);
        var now = times.nowUtc();
        return store.slots(p.id(), now.minusHours(1), now.plusDays(60)).stream()
                .filter(s -> !"OFF".equals(s.status()))
                .map(s -> new WorkSlot(s.id(), Times.iso(s.startsAt()), Times.iso(s.endsAt()), s.free(now) ? "OPEN" : s.status()))
                .toList();
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public ProviderService.Published publish(Viewer viewer, List<String> starts) {
        var p = requireProvider(viewer);
        if (starts == null || starts.isEmpty() || starts.size() > 50) throw ApiException.badRequest("SLOTS_INVALID", "一次发布 1 到 50 个档期");
        return providers.publish(p.id(), starts.stream().map(Times::parseUtc).toList());
    }

    /** 停用档期。锁定和已约的档期不能直接删改 */
    @Transactional
    public void removeSlot(Viewer viewer, long slotId) {
        var p = requireProvider(viewer);
        var now = times.nowUtc();
        int n = store.db.sql("""
                        update service_slot set status = 'OFF', booking_id = null, lock_until = null
                        where id = :id and provider_id = :p and (status = 'OPEN' or (status = 'LOCKED' and lock_until <= :now))""")
                .param("id", slotId).param("p", p.id()).param("now", now).update();
        if (n == 0) throw ApiException.conflict("SLOT_IN_USE", "已锁定或已预约的档期不能停用");
    }

    /** 结算明细：按月上半月、下半月分期。争议订单单独冻结 */
    @Transactional(readOnly = true)
    public Settlements settlements(Viewer viewer) {
        var p = requireProvider(viewer);
        var lines = store.db.sql("select code from booking where provider_id = :p and status = 'COMPLETED' order by starts_at desc limit 200")
                .param("p", p.id()).query(String.class).list().stream()
                .map(code -> store.booking(code).orElseThrow())
                .map(b -> {
                    var order = store.paidOrder(b.id());
                    int paid = order.map(TalkStore.OrderRow::amount).orElse(0);
                    int refunded = order.map(TalkStore.OrderRow::refunded).orElse(0);
                    var day = Times.tokyoDate(b.startsAt());
                    String period = "%d-%02d-%s".formatted(day.getYear(), day.getMonthValue(), day.getDayOfMonth() <= 15 ? "H1" : "H2");
                    return new SettlementLine(b.code(), Times.iso(b.startsAt()), paid, refunded, paid - refunded,
                            b.providerAmount() == null ? 0 : b.providerAmount(), b.settlement(), period);
                })
                .toList();
        int ready = lines.stream().filter(l -> "READY".equals(l.settlement())).mapToInt(SettlementLine::providerAmount).sum();
        int frozen = (int) lines.stream().filter(l -> "FROZEN".equals(l.settlement())).count();
        return new Settlements(lines, ready, frozen);
    }
}
