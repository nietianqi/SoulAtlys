package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.notify.NotificationService;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 缺席待核的处理（PRD F10，客服核实后操作）：
 * 核实为用户缺席不退款，服务者按正常订单分账；服务者缺席或平台故障全额退款，服务者零分账，不计用户缺席。
 */
@Service
public class NoShowService {

    public enum Finding { USER_ABSENT, PROVIDER_ABSENT, PLATFORM_FAULT }

    public record Pending(String code, String kind, String startsAt, String absentParty, int price) {}

    private final TalkStore store;
    private final Times times;
    private final SessionClock clock;
    private final NotificationService notifications;

    public NoShowService(TalkStore store, Times times, SessionClock clock, NotificationService notifications) {
        this.store = store;
        this.times = times;
        this.clock = clock;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<Pending> pending() {
        return store.bookingsByStatus(List.of("NO_SHOW_REVIEW")).stream()
                .map(b -> new Pending(b.code(), b.kind(), Times.iso(b.startsAt()), b.absentParty(), b.price()))
                .toList();
    }

    @Transactional
    public void resolve(String code, Finding finding) {
        var b = store.lockBooking(store.requireBooking(code).id());
        if (!"NO_SHOW_REVIEW".equals(b.status())) throw ApiException.conflict("NOT_IN_REVIEW", "这个预约不在缺席待核状态");
        var now = times.nowUtc();
        if (finding == Finding.USER_ABSENT) {
            clock.settle(b, 0, 0, RefundService.Reason.SHORTFALL, "READY", now);
        } else {
            clock.settle(b, 0, b.price(), RefundService.Reason.PROVIDER_ABSENT, "READY", now);
        }
        notifications.send(b.userId(), "ABSENCE_RESOLVED", Map.of("code", b.code(), "finding", finding.name()),
                "/talk/bookings/" + b.code(), true);
    }
}
