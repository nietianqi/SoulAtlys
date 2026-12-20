package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Codes;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.talk.ServiceRules.Window;
import com.soulatlys.talk.TalkStore.BookingRow;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 预约订单（PRD F08–F10）：锁档 10 分钟 → 付款 → 渠道通知确认 → 已预约；我的预约、取消、改期和分享一句话。
 * 首页卡片和通知不显示分享内容与会谈主题。
 */
@Service
public class BookingService {

    static final Set<String> METHODS = Set.of("CARD", "APPLE_PAY", "GOOGLE_PAY");
    static final Set<String> SOURCES = Set.of("DIRECT", "QUIZ", "COMMUNITY");
    static final Set<String> ACTIVE = Set.of("BOOKED", "IN_PROGRESS", "NO_SHOW_REVIEW");

    public record ProviderBrief(long id, String kind, String name, String glyph, String qualification) {}

    public record OrderDto(String orderNo, String status, String method, int amount, int refunded, boolean escalated) {}

    public record BookingDto(String code, String status, String kind, String lang, String mode, String direction, int price,
                             int minutes, String startsAt, String endsAt, String opensAt, String lockUntil, String serverNow,
                             ProviderBrief provider, OrderDto order, String shareText, boolean shareRevoked, boolean canEnter,
                             Integer effectiveMinutes, boolean referral, String absentParty, int reschedulesUsed, String terms, long shareVersion, String fit, boolean canReview) {}

    public record LockRequest(long slotId, String lang, String mode, String direction, String source) {}

    public record PayResult(String orderNo, String next) {}

    public record ChangeOptions(String window, boolean canCancel, int refund, boolean canReschedule, int reschedulesLeft,
                                List<ProviderService.Slot> slots, String serverNow) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final ObjectProvider<PaymentChannel> channel;
    private final RefundService refunds;
    private final WaitlistService waitlist;
    private final NotificationService notifications;

    public BookingService(TalkStore store, Times times, Features features, ObjectProvider<PaymentChannel> channel,
                          RefundService refunds, WaitlistService waitlist, NotificationService notifications) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.channel = channel;
        this.refunds = refunds;
        this.waitlist = waitlist;
        this.notifications = notifications;
    }

    /** 选择时段：锁定 10 分钟，倒计时以服务端为准。会谈语言和方式必须由用户选定 */
    @Transactional
    public BookingDto lock(Viewer viewer, LockRequest req) {
        features.requireServices();
        long userId = viewer.requireUser();
        var now = times.nowUtc();
        var slot = store.slot(req.slotId()).orElseThrow(() -> ApiException.notFound("SLOT_NOT_FOUND", "找不到这个时段"));
        var p = store.requireProvider(slot.providerId());
        if (!p.sellable(times.today())) throw ApiException.conflict("PROVIDER_UNAVAILABLE", "这位服务者暂时不可预约");
        if (req.lang() == null || !p.languageList().contains(req.lang())) throw ApiException.badRequest("LANG_REQUIRED", "请选择本次会谈语言");
        if (req.mode() == null || !p.modeList().contains(req.mode())) throw ApiException.badRequest("MODE_REQUIRED", "请选择本次会谈方式");
        if (req.direction() != null && (!ServiceRules.DIRECTIONS.contains(req.direction()) || !p.directionList().contains(req.direction()))) throw ApiException.badRequest("DIRECTION_INVALID", "方向不正确");
        String source = req.source() == null ? "DIRECT" : req.source();
        if (!SOURCES.contains(source)) throw ApiException.badRequest("SOURCE_INVALID", "来源不正确");
        if (!slot.startsAt().isAfter(now) || !slot.free(now)) throw ApiException.conflict("SLOT_TAKEN", "这个时段刚被约走了，请换一个");
        // 原单未决时禁止该用户就同一时段再次付款，其他人可另锁
        long pending = store.db.sql("select count(*) from booking where user_id = :u and slot_id = :s and status = 'CONFIRMING'")
                .param("u", userId).param("s", slot.id()).query(Long.class).single();
        if (pending > 0) throw ApiException.conflict("PAYMENT_PENDING", "上一笔付款还在确认中，请稍后查看结果");

        var kind = p.kindEnum();
        // 锁最长 10 分钟，且不越过开始时间：开始后到账的付款不再出票
        var lockUntil = java.util.Collections.min(List.of(now.plus(ServiceRules.LOCK), slot.startsAt()));
        String code = Codes.next('B', now);
        var key = new GeneratedKeyHolder();
        store.db.sql("""
                        insert into booking (code, user_id, provider_id, slot_id, kind, lang, mode, direction, source, price, minutes,
                        starts_at, ends_at, status, lock_until, terms, reschedules_used, share_revoked, crisis, referral, settlement,
                        reminded, created_at, updated_at)
                        values (:code, :u, :p, :s, :k, :l, :m, :d, :src, :price, :min, :start, :end, 'LOCKED', :lock, :terms, 0,
                        false, false, false, 'NONE', '', :now, :now)""")
                .param("code", code).param("u", userId).param("p", p.id()).param("s", slot.id()).param("k", kind.name())
                .param("l", req.lang()).param("m", req.mode()).param("d", req.direction()).param("src", source)
                .param("price", kind.price).param("min", kind.minutes).param("start", slot.startsAt()).param("end", slot.endsAt())
                .param("lock", lockUntil).param("terms", ServiceRules.TERMS).param("now", now)
                .update(key, "id");
        long bookingId = key.getKey().longValue();
        if (!store.lockSlot(slot.id(), bookingId, lockUntil, now)) {
            throw ApiException.conflict("SLOT_TAKEN", "这个时段刚被约走了，请换一个");
        }
        return dto(store.booking(bookingId).orElseThrow());
    }

    /** 付款：创建确认中的订单。确认中禁止对同一时段再次付款；客户端返回成功不直接开通，以渠道通知为准 */
    @Transactional
    public PayResult pay(Viewer viewer, String code, String method) {
        features.requireServices();
        var b = own(viewer, code, true);
        var now = times.nowUtc();
        if ("CONFIRMING".equals(b.status())) throw ApiException.conflict("PAYMENT_PENDING", "付款还在确认中，不会重复扣款");
        if (!"LOCKED".equals(b.status())) throw ApiException.conflict("NOT_PAYABLE", "这个预约不能付款");
        if (!now.isBefore(b.lockUntil())) throw ApiException.conflict("LOCK_EXPIRED", "时段保留已到期，请重新选择");
        var provider = store.requireProvider(b.providerId());
        if (!provider.sellable(times.today()) || !provider.languageList().contains(b.lang())
                || !provider.modeList().contains(b.mode()) || (b.direction() != null && !provider.directionList().contains(b.direction()))) {
            throw ApiException.conflict("PROVIDER_UNAVAILABLE", "会谈条件已变更，请重新选择");
        }
        if (!METHODS.contains(method)) throw ApiException.badRequest("METHOD_INVALID", "支付方式不正确");
        PaymentChannel ch = channel.getIfAvailable();
        if (ch == null) throw ApiException.conflict("SALES_CLOSED", "暂未开放购买");

        String orderNo = Codes.next('P', now);
        store.db.sql("""
                        insert into payment_order (order_no, user_id, booking_id, amount, currency, method, status, refunded, escalated,
                        created_at, updated_at) values (:n, :u, :b, :a, 'JPY', :m, 'CONFIRMING', 0, false, :t, :t)""")
                .param("n", orderNo).param("u", b.userId()).param("b", b.id()).param("a", b.price()).param("m", method).param("t", now)
                .update();
        store.setBookingStatus(b.id(), "LOCKED", "CONFIRMING", now);
        return new PayResult(orderNo, ch.start(store.order(orderNo).orElseThrow()));
    }

    @Transactional(readOnly = true)
    public BookingDto get(Viewer viewer, String code) {
        features.requireServices();
        return dto(own(viewer, code, false));
    }

    /** 我的预约。从未付款的锁定记录不列出 */
    @Transactional(readOnly = true)
    public List<BookingDto> mine(Viewer viewer) {
        features.requireServices();
        long userId = viewer.requireUser();
        return store.bookingsOfUser(userId).stream()
                .filter(b -> !"LOCKED".equals(b.status()) && !("LOCK_EXPIRED".equals(b.status()) && store.ordersOfBooking(b.id()).isEmpty()))
                .map(this::dto)
                .toList();
    }

    /** 首页置顶的最近一场。不含分享内容 */
    @Transactional(readOnly = true)
    public BookingDto upcoming(Viewer viewer) {
        features.requireServices();
        if (!viewer.loggedIn()) return null;
        var now = times.nowUtc();
        return store.bookingsOfUser(viewer.userId()).stream()
                .filter(b -> ACTIVE.contains(b.status()) && b.endsAt().isAfter(now))
                .min(java.util.Comparator.comparing(BookingRow::startsAt))
                .map(b -> withoutShare(dto(b)))
                .orElse(null);
    }

    // ---------- 取消与改期（PRD F10 退改与迟到判定表） ----------

    @Transactional(readOnly = true)
    public ChangeOptions changeOptions(Viewer viewer, String code) {
        var b = own(viewer, code, false);
        var now = times.nowUtc();
        if (!"BOOKED".equals(b.status())) {
            return new ChangeOptions(Window.STARTED.name(), false, 0, false, 0, List.of(), Times.iso(now));
        }
        var window = ServiceRules.window(now, b.startsAt());
        var slots = rescheduleSlots(b, window, now);
        boolean canCancel = ServiceRules.canCancel(window, !slots.isEmpty());
        boolean canReschedule = ServiceRules.canReschedule(window, b.reschedulesUsed());
        int left = window == Window.EARLY ? ServiceRules.LATE_RESCHEDULES : Math.max(0, ServiceRules.LATE_RESCHEDULES - b.reschedulesUsed());
        return new ChangeOptions(window.name(), canCancel, canCancel ? b.price() : 0, canReschedule, left,
                canReschedule ? slots : List.of(), Times.iso(now));
    }

    /** 取消即全额退款，按服务端收到申请的时刻判定 */
    @Transactional
    public BookingDto cancel(Viewer viewer, String code) {
        var b = own(viewer, code, true);
        var now = times.nowUtc();
        if (!"BOOKED".equals(b.status())) throw ApiException.conflict("NOT_CANCELLABLE", "这个预约不能取消");
        var window = ServiceRules.window(now, b.startsAt());
        if (!ServiceRules.canCancel(window, !rescheduleSlots(b, window, now).isEmpty())) {
            throw ApiException.conflict("CANCEL_NOT_ALLOWED", "开始前不足 24 小时，可以改期一次");
        }
        store.db.sql("update booking set status = 'CANCELLED', share_text = null, share_revoked = true, share_version = share_version + 1, settlement = 'NONE', updated_at = :t where id = :id")
                .param("t", now).param("id", b.id()).update();
        if (store.releaseSlot(b.slotId(), b.id())) waitlist.onSlotFreed(b.slotId(), b.userId());
        store.paidOrder(b.id()).ifPresent(o -> refunds.refund(o.orderNo(), b.price(), RefundService.Reason.CANCEL));
        notifyBoth(b, "BOOKING_CANCELLED", b.startsAt());
        return dto(store.booking(b.id()).orElseThrow());
    }

    /** 改期：先锁新档再换，新档确认才释放原档；抢档失败保留原预约且不扣次数 */
    @Transactional
    public BookingDto reschedule(Viewer viewer, String code, long slotId) {
        var b = own(viewer, code, true);
        var now = times.nowUtc();
        if (!"BOOKED".equals(b.status())) throw ApiException.conflict("NOT_RESCHEDULABLE", "这个预约不能改期");
        var window = ServiceRules.window(now, b.startsAt());
        if (!ServiceRules.canReschedule(window, b.reschedulesUsed())) {
            throw ApiException.conflict("RESCHEDULE_USED", "改期次数已用完，请联系客服");
        }
        var allowed = rescheduleSlots(b, window, now).stream().anyMatch(s -> s.id() == slotId);
        if (!allowed) throw ApiException.conflict("SLOT_TAKEN", "这个时段不能选，请换一个");
        var slot = store.slot(slotId).orElseThrow();
        if (!store.bookFreeSlot(slotId, b.id(), now)) throw ApiException.conflict("SLOT_TAKEN", "这个时段刚被约走了，请换一个");
        long oldSlot = b.slotId();
        store.db.sql("""
                        update booking set slot_id = :s, starts_at = :start, ends_at = :end, reschedules_used = reschedules_used + :inc,
                        share_text = null, share_revoked = true, share_version = share_version + 1, reminded = '', updated_at = :t where id = :id""")
                .param("s", slotId).param("start", slot.startsAt()).param("end", slot.endsAt())
                .param("inc", window == Window.LATE ? 1 : 0).param("t", now).param("id", b.id()).update();
        // 先结束本人相同条件的候补，再释放原档：原档只通知其他候补，不通知改期的本人
        waitlist.fulfilled(store.booking(b.id()).orElseThrow());
        if (store.releaseSlot(oldSlot, b.id())) waitlist.onSlotFreed(oldSlot, b.userId());
        notifyBoth(b, "BOOKING_RESCHEDULED", slot.startsAt());
        return dto(store.booking(b.id()).orElseThrow());
    }

    /** 可改的档期：原服务者、会谈语言仍可用；不足 24 小时时限未来七天 */
    private List<ProviderService.Slot> rescheduleSlots(BookingRow b, Window window, LocalDateTime now) {
        if (window == Window.STARTED) return List.of();
        var p = store.requireProvider(b.providerId());
        if (!p.sellable(times.today()) || !p.languageList().contains(b.lang()) || !p.modeList().contains(b.mode())) return List.of();
        var until = now.plusDays(window == Window.LATE ? ServiceRules.RESCHEDULE_DAYS : ProviderService.BOOKABLE_DAYS);
        return store.freeSlots(p.id(), now, until, now).stream()
                .filter(s -> s.id() != b.slotId())
                .map(s -> new ProviderService.Slot(s.id(), Times.iso(s.startsAt())))
                .toList();
    }

    // ---------- 分享一句话（PRD T03-3）：对方只看到这句话，撤回后立即不可见 ----------

    @Transactional
    public BookingDto share(Viewer viewer, String code, String text, long version) {
        var b = own(viewer, code, true);
        if (b.shareVersion() != version || b.visibleShare(times.nowUtc()) != null) {
            throw ApiException.conflict("SHARE_CHANGED", "授权已变化，请刷新后重新预览");
        }
        if (!b.canShare(times.nowUtc())) {
            throw ApiException.conflict("SHARE_CLOSED", "会谈已结束，不能再分享");
        }
        String t = text == null ? "" : text.strip();
        if (t.isEmpty() || t.length() > 200) throw ApiException.badRequest("SHARE_INVALID", "分享内容为 1 到 200 个字");
        store.db.sql("update booking set share_text = :s, share_revoked = false, share_version = share_version + 1, updated_at = :t where id = :id")
                .param("s", t).param("t", times.nowUtc()).param("id", b.id()).update();
        return dto(store.booking(b.id()).orElseThrow());
    }

    @Transactional
    public BookingDto revokeShare(Viewer viewer, String code, long version) {
        var b = own(viewer, code, true);
        if (b.shareRevoked() && b.shareText() == null) return dto(b);
        if (version != b.shareVersion()) {
            throw ApiException.conflict("SHARE_CHANGED", "授权已变化，请刷新后确认");
        }
        store.db.sql("update booking set share_text = null, share_revoked = true, share_version = share_version + 1, updated_at = :t where id = :id")
                .param("t", times.nowUtc()).param("id", b.id()).update();
        return dto(store.booking(b.id()).orElseThrow());
    }

    private static boolean canReview(BookingRow b) {
        return "COMPLETED".equals(b.status()) && !b.crisis() && b.absentParty() == null
                && b.effectiveMinutes() != null && b.effectiveMinutes() > 0 && !"FROZEN".equals(b.settlement());
    }

    @Transactional
    public BookingDto feedback(Viewer viewer, String code, String fit) {
        var b = own(viewer, code, true);
        if (!canReview(b)) throw ApiException.conflict("REVIEW_CLOSED", "此预约不能评价");
        if (!Set.of("GOOD", "NEUTRAL", "MISMATCH").contains(fit)) throw ApiException.badRequest("FIT_INVALID", "评价选项不正确");
        store.db.sql("update booking set fit = :f, updated_at = :t where id = :id")
                .param("f", fit).param("t", times.nowUtc()).param("id", b.id()).update();
        return dto(store.booking(b.id()).orElseThrow());
    }

    // ---------- 内部 ----------

    private BookingRow own(Viewer viewer, String code, boolean forUpdate) {
        long userId = viewer.requireUser();
        var b = store.booking(code).filter(x -> x.userId() == userId)
                .orElseThrow(() -> ApiException.notFound("BOOKING_NOT_FOUND", "找不到这个预约"));
        return forUpdate ? store.lockBooking(b.id()) : b;
    }

    void notifyBoth(BookingRow b, String kind, LocalDateTime at) {
        var params = Map.of("code", b.code(), "at", Times.iso(at), "kind", b.kind());
        notifications.send(b.userId(), kind, params, "/talk/bookings/" + b.code(), true);
        store.provider(b.providerId()).map(TalkStore.ProviderRow::userId).ifPresent(uid ->
                notifications.send(uid, "WORK_" + kind, params, "/work", true));
    }

    BookingDto dto(BookingRow b) {
        var now = times.nowUtc();
        var p = store.requireProvider(b.providerId());
        // 显示最近一次付款：被取代的旧付款即使后来到账，也只会被退款，不代表这个预约
        OrderDto order = store.latestOrder(b.id())
                .map(o -> new OrderDto(o.orderNo(), o.status(), o.method(), o.amount(), o.refunded(), o.escalated()))
                .orElse(null);
        var opensAt = b.startsAt().minus(ServiceRules.ENTER_BEFORE);
        boolean canEnter = ACTIVE.contains(b.status()) && !now.isBefore(opensAt) && now.isBefore(b.endsAt());
        return new BookingDto(b.code(), b.status(), b.kind(), b.lang(), b.mode(), b.direction(), b.price(), b.minutes(),
                Times.iso(b.startsAt()), Times.iso(b.endsAt()), Times.iso(opensAt), Times.iso(b.lockUntil()), Times.iso(now),
                new ProviderBrief(p.id(), p.kind(), p.name(), p.name().substring(0, 1), p.qualification()),
                order, b.visibleShare(now), b.shareRevoked(), canEnter, b.effectiveMinutes(), b.referral(), b.absentParty(),
                b.reschedulesUsed(), b.terms(), b.shareVersion(), b.fit(), canReview(b));
    }

    private static BookingDto withoutShare(BookingDto d) {
        return new BookingDto(d.code(), d.status(), d.kind(), d.lang(), d.mode(), null, d.price(), d.minutes(), d.startsAt(),
                d.endsAt(), d.opensAt(), d.lockUntil(), d.serverNow(), d.provider(), null, null, false, d.canEnter(),
                d.effectiveMinutes(), false, null, d.reschedulesUsed(), d.terms(), 0, null, false);
    }

    static boolean validLang(String tag) {
        return Lang.fromTag(tag).isPresent();
    }
}
