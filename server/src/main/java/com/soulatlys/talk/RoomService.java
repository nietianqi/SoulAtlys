package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.safety.SafetyService;
import com.soulatlys.talk.ServiceRules.Party;
import com.soulatlys.talk.TalkStore.BookingRow;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 会谈室（PRD F10）。只有预约双方可以加入，开始前 10 分钟开放等候区。只记进出时间，不录音录像，不自动翻译。
 * 文字倾诉的消息结束后服务者端不可再看；用户本人在保存期（30 日）内可看。
 * 语音和视频需要实时通话服务，尚未接入：会谈室先提供设备测试和进出记录。
 */
@Service
public class RoomService {

    private static final Logger log = LoggerFactory.getLogger(RoomService.class);

    public record Msg(long id, String sender, String body, String at) {}

    public record RoomView(String code, String role, String kind, String mode, String lang, String status, String startsAt,
                           String endsAt, String opensAt, String serverNow, boolean canEnter, boolean started, boolean ended,
                           String providerName, String share, boolean counterpartOnline, List<Msg> messages,
                           boolean messagesClosed, Integer effectiveMinutes, int refunded, boolean referral, boolean crisis) {}

    public record Sent(Msg message, boolean crisis) {}

    private record PresenceRow(long id, LocalDateTime joinedAt, LocalDateTime lastSeenAt, boolean closed) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final SafetyService safety;

    public RoomService(TalkStore store, Times times, Features features, SafetyService safety) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.safety = safety;
    }

    @Transactional(readOnly = true)
    public RoomView view(Viewer viewer, String code) {
        features.requireServices();
        var b = store.requireBooking(code);
        var party = party(viewer, b);
        var now = times.nowUtc();
        boolean ended = !now.isBefore(b.endsAt()) || "COMPLETED".equals(b.status());
        boolean providerSees = party == Party.PROVIDER && !ended;
        List<Msg> messages = List.of();
        boolean closed = false;
        if ("TEXT".equals(b.mode())) {
            if (party == Party.USER || providerSees) {
                messages = store.db.sql("select id, sender, body, created_at from room_message where booking_id = :b order by created_at, id")
                        .param("b", b.id()).query((rs, i) -> new Msg(rs.getLong(1), rs.getString(2), rs.getString(3),
                                Times.iso(rs.getObject(4, LocalDateTime.class)))).list();
            } else {
                closed = true;
            }
        }
        String share = party == Party.PROVIDER ? b.visibleShare(now) : null;
        var other = party == Party.USER ? Party.PROVIDER : Party.USER;
        boolean otherOnline = latest(b.id(), other).filter(p -> !p.closed() && p.lastSeenAt().isAfter(now.minus(ServiceRules.PRESENCE_TIMEOUT))).isPresent();
        int refunded = store.paidOrder(b.id()).map(TalkStore.OrderRow::refunded).orElse(0);
        var provider = store.requireProvider(b.providerId());
        return new RoomView(b.code(), party.name(), b.kind(), b.mode(), b.lang(), b.status(), Times.iso(b.startsAt()),
                Times.iso(b.endsAt()), Times.iso(b.startsAt().minus(ServiceRules.ENTER_BEFORE)), Times.iso(now), canEnter(b, now),
                !now.isBefore(b.startsAt()), ended, provider.name(), share, otherOnline, messages, closed, b.effectiveMinutes(),
                party == Party.USER ? refunded : 0, b.referral(), party == Party.USER && b.crisis());
    }

    /** 在会谈室时每 15 秒调用一次，记录在线区间；双方都在且已到开始时间时进入“进行中” */
    @Transactional
    public RoomView heartbeat(Viewer viewer, String code) {
        features.requireServices();
        var b = store.requireBooking(code);
        var party = party(viewer, b);
        var now = times.nowUtc();
        if (!canEnter(b, now)) throw ApiException.conflict("ROOM_CLOSED", "现在不能进入会谈室");
        var last = latest(b.id(), party);
        if (last.isPresent() && !last.get().closed() && last.get().lastSeenAt().isAfter(now.minus(ServiceRules.PRESENCE_TIMEOUT))) {
            store.db.sql("update room_presence set last_seen_at = :t where id = :id").param("t", now).param("id", last.get().id()).update();
        } else {
            store.db.sql("insert into room_presence (booking_id, party, joined_at, last_seen_at, closed) values (:b, :p, :t, :t, false)")
                    .param("b", b.id()).param("p", party.name()).param("t", now).update();
        }
        var other = party == Party.USER ? Party.PROVIDER : Party.USER;
        boolean otherOnline = latest(b.id(), other).filter(p -> !p.closed() && p.lastSeenAt().isAfter(now.minus(ServiceRules.PRESENCE_TIMEOUT))).isPresent();
        if (otherOnline && !now.isBefore(b.startsAt())) store.setBookingStatus(b.id(), "BOOKED", "IN_PROGRESS", now);
        return view(viewer, code);
    }

    @Transactional
    public void leave(Viewer viewer, String code) {
        var b = store.requireBooking(code);
        var party = party(viewer, b);
        latest(b.id(), party).filter(p -> !p.closed()).ifPresent(p ->
                store.db.sql("update room_presence set closed = true, last_seen_at = :t where id = :id")
                        .param("t", times.nowUtc()).param("id", p.id()).update());
    }

    /** 文字倾诉发消息。用户消息出现危机信号时显示求助资源并通知值班人员，该单结算转人工复核 */
    @Transactional
    public Sent send(Viewer viewer, String code, String body) {
        features.requireServices();
        var b = store.requireBooking(code);
        var party = party(viewer, b);
        var now = times.nowUtc();
        if (!"TEXT".equals(b.mode())) throw ApiException.badRequest("NOT_TEXT", "这场会谈不是文字方式");
        if (now.isBefore(b.startsAt()) || !now.isBefore(b.endsAt()) || !BookingService.ACTIVE.contains(b.status())) {
            throw ApiException.conflict("ROOM_CLOSED", "会谈开始后才能发消息");
        }
        String text = body == null ? "" : body.strip();
        if (text.isEmpty() || text.length() > 1000) throw ApiException.badRequest("MESSAGE_INVALID", "消息为 1 到 1000 个字");
        var key = new org.springframework.jdbc.support.GeneratedKeyHolder();
        store.db.sql("insert into room_message (booking_id, sender, body, created_at) values (:b, :s, :body, :t)")
                .param("b", b.id()).param("s", party.name()).param("body", text).param("t", now).update(key, "id");
        boolean crisis = party == Party.USER && safety.crisis(text);
        if (crisis) {
            store.db.sql("update booking set crisis = true, updated_at = :t where id = :id").param("t", now).param("id", b.id()).update();
            store.db.sql("insert into safety_alert (booking_id, created_at) values (:b, :t)").param("b", b.id()).param("t", now).update();
            log.warn("会谈 {} 出现危机信号，已通知值班人员", b.code());
        }
        return new Sent(new Msg(key.getKey().longValue(), party.name(), text, Times.iso(now)), crisis);
    }

    /** 倾听师认为需要专业帮助时标记转介，结束页附上咨询或就医入口。不替用户下单，不按转介收费 */
    @Transactional
    public void referral(Viewer viewer, String code) {
        var b = store.requireBooking(code);
        if (party(viewer, b) != Party.PROVIDER) throw ApiException.notFound("BOOKING_NOT_FOUND", "找不到这个预约");
        store.db.sql("update booking set referral = true, updated_at = :t where id = :id").param("t", times.nowUtc()).param("id", b.id()).update();
    }

    // ---------- 内部 ----------

    static boolean canEnter(BookingRow b, LocalDateTime now) {
        return BookingService.ACTIVE.contains(b.status()) && !now.isBefore(b.startsAt().minus(ServiceRules.ENTER_BEFORE)) && now.isBefore(b.endsAt());
    }

    /** 只有预约双方可以访问；其他人一律当作不存在 */
    private Party party(Viewer viewer, BookingRow b) {
        long userId = viewer.requireUser();
        if (b.userId() == userId) return Party.USER;
        var p = store.requireProvider(b.providerId());
        if (p.userId() != null && p.userId() == userId) return Party.PROVIDER;
        throw ApiException.notFound("BOOKING_NOT_FOUND", "找不到这个预约");
    }

    private Optional<PresenceRow> latest(long bookingId, Party party) {
        return store.db.sql("select id, joined_at, last_seen_at, closed from room_presence where booking_id = :b and party = :p order by id desc limit 1")
                .param("b", bookingId).param("p", party.name()).query(PresenceRow.class).optional();
    }

    /** 在线区间。未主动离开的记录，最后一次心跳后的一个心跳间隔（15 秒）内仍视为在线 */
    List<ServiceRules.Span> spans(long bookingId, Party party) {
        return store.db.sql("select joined_at, last_seen_at, closed from room_presence where booking_id = :b and party = :p")
                .param("b", bookingId).param("p", party.name())
                .query((rs, i) -> new ServiceRules.Span(
                        ServiceRules.sec(rs.getObject(1, LocalDateTime.class)),
                        ServiceRules.sec(rs.getObject(2, LocalDateTime.class)) + (rs.getBoolean(3) ? 0 : HEARTBEAT_SECONDS)))
                .list();
    }

    /** 前端在会谈室里每 15 秒报一次心跳 */
    static final long HEARTBEAT_SECONDS = 15;

    List<ServiceRules.Message> messages(long bookingId) {
        return store.db.sql("select sender, created_at from room_message where booking_id = :b")
                .param("b", bookingId)
                .query((rs, i) -> new ServiceRules.Message(Party.valueOf(rs.getString(1)), rs.getObject(2, LocalDateTime.class)))
                .list();
    }
}
