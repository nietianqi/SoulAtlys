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

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(BookingService.class);

    static final Set<String> METHODS = Set.of("CARD", "APPLE_PAY", "GOOGLE_PAY");
    /** RETURN 是从“谈过的人”或会谈结束页再约同一位 */
    static final Set<String> SOURCES = Set.of("DIRECT", "QUIZ", "COMMUNITY", "RETURN");
    static final Set<String> ACTIVE = Set.of("BOOKED", "IN_PROGRESS", "NO_SHOW_REVIEW");

    public record ProviderBrief(long id, String kind, String name, String glyph, String qualification) {}

    public record OrderDto(String orderNo, String status, String method, int amount, int refunded, boolean escalated, int pendingRefund, boolean refundFailed) {}

    public record BookingDto(String code, String status, String kind, String lang, String mode, String direction, int price,
                             int minutes, String startsAt, String endsAt, String opensAt, String lockUntil, String serverNow,
                             ProviderBrief provider, OrderDto order, String shareText, boolean shareRevoked, boolean canEnter,
                             Integer effectiveMinutes, boolean referral, String absentParty, int reschedulesUsed, String terms, long shareVersion, String fit, boolean canReview,
                             FollowUpService.FollowUp followUp) {}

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
    private final FollowUpService followUps;
    private final org.springframework.transaction.support.TransactionTemplate tx;

    public BookingService(TalkStore store, Times times, Features features, ObjectProvider<PaymentChannel> channel,
                          RefundService refunds, WaitlistService waitlist, NotificationService notifications,
                          FollowUpService followUps, org.springframework.transaction.support.TransactionTemplate tx) {
        this.tx = tx;
        this.store = store;
        this.times = times;
        this.features = features;
        this.channel = channel;
        this.refunds = refunds;
        this.waitlist = waitlist;
        this.notifications = notifications;
        this.followUps = followUps;
    }

    /** 现在能不能下单、开放哪些会谈方式 */
    public record Open(boolean sales, List<String> modes, int closeSeconds) {}

    public Open open() {
        features.requireServices();
        var ch = channel.getIfAvailable();
        return new Open(ch != null && ch.salesEnabled(), store.openModes(), ch != null && !ch.local() ? (int) PaymentSync.CLOSE_BEFORE.toSeconds() : 0);
    }

    /** 选择时段：锁定 10 分钟，倒计时以服务端为准。会谈语言和方式必须由用户选定 */
    @Transactional
    public BookingDto lock(Viewer viewer, LockRequest req) {
        features.requireServices();
        long userId = viewer.requireUser();
        if (!open().sales()) throw ApiException.conflict("SALES_CLOSED", "暂未开放购买");
        var now = times.nowUtc();
        var slot = store.slot(req.slotId()).orElseThrow(() -> ApiException.notFound("SLOT_NOT_FOUND", "找不到这个时段"));
        var p = store.requireProvider(slot.providerId());
        if (java.util.Objects.equals(p.userId(), userId)) throw ApiException.conflict("OWN_PROVIDER", "不能预约自己");
        if (!p.sellable(times.today()) || !p.covers(slot.startsAt())) throw ApiException.conflict("PROVIDER_UNAVAILABLE", "这位服务者暂时不可预约");
        if (req.lang() == null || !p.languageList().contains(req.lang())) throw ApiException.badRequest("LANG_REQUIRED", "请选择本次会谈语言");
        if (req.mode() == null || !p.modeList().contains(req.mode())) throw ApiException.badRequest("MODE_REQUIRED", "请选择本次会谈方式");
        if (req.direction() != null && (!ServiceRules.DIRECTIONS.contains(req.direction()) || !p.directionList().contains(req.direction()))) throw ApiException.badRequest("DIRECTION_INVALID", "方向不正确");
        String source = req.source() == null ? "DIRECT" : req.source();
        if (!SOURCES.contains(source)) throw ApiException.badRequest("SOURCE_INVALID", "来源不正确");
        if (!slot.startsAt().isAfter(now.plusSeconds(open().closeSeconds())) || !slot.free(now)) throw ApiException.conflict("SLOT_TAKEN", "这个时段刚被约走了，请换一个");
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

    /**
     * 付款：先登记确认中的订单，提交后再请渠道开收款页，渠道慢或出错时不占着数据库。确认中禁止对同一时段再次付款；
     * 客户端返回成功不直接开通，以渠道的结果为准。
     */
    public PayResult pay(Viewer viewer, String code, String method, Lang lang) {
        features.requireServices();
        PaymentChannel ch = channel.getIfAvailable();
        if (ch == null || !ch.salesEnabled()) throw ApiException.conflict("SALES_CLOSED", "暂未开放购买");
        var sale = tx.execute(s -> register(viewer, code, method, lang, ch.name()));
        PaymentChannel.Started started;
        try {
            started = ch.start(sale);
        } catch (RuntimeException e) {
            log.warn("订单 {} 的付款页面没有打开：{}", sale.orderNo(), e.toString());
            // 用户还没见到收款页，不会扣款：撤掉这一笔，时段保留期内可以再付
            tx.executeWithoutResult(s -> withdraw(code, sale.orderNo()));
            throw StripeChannel.startFailed();
        }
        int saved = store.db.sql("update payment_order set channel_ref = :r where order_no = :n and status = 'CONFIRMING'")
                .param("r", started.ref()).param("n", sale.orderNo()).update();
        if (saved == 0) throw StripeChannel.startFailed();
        return new PayResult(sale.orderNo(), started.next());
    }

    public PayResult pay(Viewer viewer, String code, String method) {
        return pay(viewer, code, method, Lang.DEFAULT);
    }

    private void withdraw(String code, String orderNo) {
        var b = store.lockBooking(store.requireBooking(code).id());
        var now = times.nowUtc();
        int n = store.db.sql("update payment_order set status = 'FAILED', updated_at = :t where order_no = :n and status = 'CONFIRMING'")
                .param("t", now).param("n", orderNo).update();
        if (n == 1) store.setBookingStatus(b.id(), "CONFIRMING", "LOCKED", now);
    }

    private PaymentChannel.Sale register(Viewer viewer, String code, String method, Lang lang, String channelName) {
        var b = own(viewer, code, true);
        var now = times.nowUtc();
        if ("CONFIRMING".equals(b.status())) throw ApiException.conflict("PAYMENT_PENDING", "付款还在确认中，不会重复扣款");
        if (!"LOCKED".equals(b.status())) throw ApiException.conflict("NOT_PAYABLE", "这个预约不能付款");
        if (!now.plusSeconds(open().closeSeconds()).isBefore(b.lockUntil())) throw ApiException.conflict("LOCK_EXPIRED", "时段保留已到期，请重新选择");
        var provider = store.requireProvider(b.providerId());
        if (!provider.sellable(times.today()) || !provider.covers(b.startsAt()) || !provider.languageList().contains(b.lang())
                || !provider.modeList().contains(b.mode()) || (b.direction() != null && !provider.directionList().contains(b.direction()))) {
            throw ApiException.conflict("PROVIDER_UNAVAILABLE", "会谈条件已变更，请重新选择");
        }
        if (!METHODS.contains(method)) throw ApiException.badRequest("METHOD_INVALID", "支付方式不正确");

        String orderNo = Codes.next('P', now);
        store.db.sql("""
                        insert into payment_order (order_no, user_id, booking_id, amount, currency, method, status, refunded, escalated,
                        created_at, updated_at, channel) values (:n, :u, :b, :a, 'JPY', :m, 'CONFIRMING', 0, false, :t, :t, :c)""")
                .param("c", channelName)
                .param("n", orderNo).param("u", b.userId()).param("b", b.id()).param("a", b.price()).param("m", method).param("t", now)
                .update();
        store.setBookingStatus(b.id(), "LOCKED", "CONFIRMING", now);
        return new PaymentChannel.Sale(orderNo, b.price(), StripeChannel.title(b.mode(), b.minutes(), lang),
                "/" + lang.tag() + "/talk/bookings/" + b.code() + "/result", lang, now, true);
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

    /** 取消即全额退款，按服务端收到申请的时刻判定。退款在取消生效后才提交给渠道，所以最后再读一次 */
    public BookingDto cancel(Viewer viewer, String code) {
        tx.executeWithoutResult(s -> doCancel(viewer, code));
        return dto(own(viewer, code, false));
    }

    private void doCancel(Viewer viewer, String code) {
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
        return store.freeSlots(p, now, until, now).stream()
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

    /** 谈完可以评价和约好回来看看。出现危机信号或结算冻结的不问 */
    static boolean canReview(BookingRow b) {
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
                .map(o -> new OrderDto(o.orderNo(), o.status(), o.method(), o.amount(), o.refunded(), o.escalated(),
                        refunds.pending(o.id()), store.refundsOfOrder(o.id()).stream().anyMatch(r -> "FAILED".equals(r.status()))))
                .orElse(null);
        var opensAt = b.startsAt().minus(ServiceRules.ENTER_BEFORE);
        boolean canEnter = ACTIVE.contains(b.status()) && !now.isBefore(opensAt) && now.isBefore(b.endsAt());
        return new BookingDto(b.code(), b.status(), b.kind(), b.lang(), b.mode(), b.direction(), b.price(), b.minutes(),
                Times.iso(b.startsAt()), Times.iso(b.endsAt()), Times.iso(opensAt), Times.iso(b.lockUntil()), Times.iso(now),
                new ProviderBrief(p.id(), p.kind(), p.name(), p.name().substring(0, 1), p.qualification()),
                order, b.visibleShare(now), b.shareRevoked(), canEnter, b.effectiveMinutes(), b.referral(), b.absentParty(),
                b.reschedulesUsed(), b.terms(), b.shareVersion(), b.fit(), canReview(b),
                canReview(b) ? followUps.of(b.id()).orElse(null) : null);
    }

    private static BookingDto withoutShare(BookingDto d) {
        return new BookingDto(d.code(), d.status(), d.kind(), d.lang(), d.mode(), null, d.price(), d.minutes(), d.startsAt(),
                d.endsAt(), d.opensAt(), d.lockUntil(), d.serverNow(), d.provider(), null, null, false, d.canEnter(),
                d.effectiveMinutes(), false, null, d.reschedulesUsed(), d.terms(), 0, null, false, null);
    }

    static boolean validLang(String tag) {
        return Lang.fromTag(tag).isPresent();
    }
}
