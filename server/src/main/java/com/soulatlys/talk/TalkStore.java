package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Component;

/** 倾诉与咨询的数据读写。条件更新（锁档、确认）都在这里，保证同一档期只被一单占用。 */
@Component
public class TalkStore {

    public record ProviderRow(long id, Long userId, String kind, String name, String region, String languages, String modes,
                              String directions, String bio, String limits, String qualification, String issuer,
                              LocalDate verifiedOn, LocalDate expiresOn, LocalDate trainingOn, LocalDate supervisionDue,
                              boolean certifiedReply, String status) {

        public ServiceRules.Kind kindEnum() {
            return ServiceRules.Kind.valueOf(kind);
        }

        public List<String> languageList() {
            return split(languages);
        }

        public List<String> modeList() {
            return split(modes).stream().filter(m -> supports(kindEnum(), m)).distinct().toList();
        }

        /** 只留下现在能真正提供的方式 */
        ProviderRow only(List<String> open) {
            return new ProviderRow(id, userId, kind, name, region, languages, String.join(",", split(modes).stream().filter(open::contains).toList()),
                    directions, bio, limits, qualification, issuer, verifiedOn, expiresOn, trainingOn, supervisionDue, certifiedReply, status);
        }

        public static boolean supports(ServiceRules.Kind kind, String mode) {
            return kind == ServiceRules.Kind.COUNSELOR ? "VIDEO".equals(mode) : "VOICE".equals(mode) || "TEXT".equals(mode);
        }

        public List<String> directionList() {
            return split(directions);
        }

        /** 资质和督导有效期包含截止日，按会谈在东京的开始日判断。 */
        public boolean covers(LocalDateTime start) {
            return sellable(Times.tokyoDate(start));
        }

        /** 可售：专业资格有效，并且现在至少有一种能提供的会谈方式（PRD F09 详情与确认） */
        public boolean sellable(LocalDate today) {
            return !modeList().isEmpty() && qualified(today);
        }

        /** 专业资格有效：资质或培训有效、督导未逾期、没有停用。和现在开放哪些会谈方式无关 */
        public boolean qualified(LocalDate today) {
            if (!"ACTIVE".equals(status) || !"JP".equals(region)) return false;
            if (kindEnum() == ServiceRules.Kind.COUNSELOR) {
                return qualification != null && verifiedOn != null && (expiresOn == null || !expiresOn.isBefore(today));
            }
            return trainingOn != null && supervisionDue != null && !supervisionDue.isBefore(today);
        }
    }

    public record SlotRow(long id, long providerId, LocalDateTime startsAt, LocalDateTime endsAt, String status, Long bookingId,
                          LocalDateTime lockUntil) {

        /** 可约：OPEN，或锁定已过期 */
        public boolean free(LocalDateTime now) {
            return "OPEN".equals(status) || ("LOCKED".equals(status) && lockUntil != null && !now.isBefore(lockUntil));
        }
    }

    public record BookingRow(long id, String code, long userId, long providerId, long slotId, String kind, String lang, String mode,
                             String direction, String source, int price, int minutes, LocalDateTime startsAt, LocalDateTime endsAt,
                             String status, LocalDateTime lockUntil, String terms, int reschedulesUsed, String shareText,
                             boolean shareRevoked, boolean crisis, boolean referral, String absentParty, Integer effectiveMinutes,
                             Integer providerAmount, Integer platformAmount, String settlement, String reminded, long shareVersion, String fit,
                             LocalDateTime createdAt) {

        public ServiceRules.Kind kindEnum() {
            return ServiceRules.Kind.valueOf(kind);
        }

        public boolean canShare(LocalDateTime now) {
            return ("BOOKED".equals(status) || "IN_PROGRESS".equals(status)) && now.isBefore(endsAt);
        }

        public String visibleShare(LocalDateTime now) {
            return canShare(now) && !shareRevoked ? shareText : null;
        }
    }

    public record OrderRow(long id, String orderNo, long userId, long bookingId, int amount, String currency, String method,
                           String status, int refunded, boolean escalated, LocalDateTime createdAt, LocalDateTime paidAt,
                           String channel, String channelRef, String channelPay, boolean disputed) {}

    /** 退款单。PENDING 已登记、等渠道结果，SUCCEEDED 已退，FAILED 转人工 */
    public record RefundRow(long id, String refundNo, long orderId, int amount, String reason, String status, LocalDateTime createdAt,
                            LocalDateTime doneAt, String channelRef, int tries, LocalDateTime triedAt, int generation, boolean offline) {}

    static List<String> split(String csv) {
        return csv == null || csv.isBlank() ? List.of() : Arrays.stream(csv.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private static final String BOOKING_COLUMNS = """
            id, code, user_id, provider_id, slot_id, kind, lang, mode, direction, source, price, minutes, starts_at, ends_at,
            status, lock_until, terms, reschedules_used, share_text, share_revoked, crisis, referral, absent_party,
            effective_minutes, provider_amount, platform_amount, settlement, reminded, share_version, fit, created_at""";

    final JdbcClient db;
    private final List<String> openModes;

    /** openModes 是现在开放预约的会谈方式：通话还没接入时只开文字，没开的方式不显示也不能下单 */
    public TalkStore(JdbcClient db, @org.springframework.beans.factory.annotation.Value("${app.open-modes:TEXT}") String openModes) {
        this.db = db;
        this.openModes = split(openModes);
    }

    public List<String> openModes() {
        return openModes;
    }

    // ---------- 服务者 ----------

    public List<ProviderRow> providers() {
        return db.sql("select * from provider order by id").query(ProviderRow.class).list().stream().map(p -> p.only(openModes)).toList();
    }

    public Optional<ProviderRow> provider(long id) {
        return db.sql("select * from provider where id = :id").param("id", id).query(ProviderRow.class).optional().map(p -> p.only(openModes));
    }

    public Optional<ProviderRow> providerOfUser(long userId) {
        return db.sql("select * from provider where user_id = :u").param("u", userId).query(ProviderRow.class).optional().map(p -> p.only(openModes));
    }

    public ProviderRow requireProvider(long id) {
        return provider(id).orElseThrow(() -> ApiException.notFound("PROVIDER_NOT_FOUND", "找不到这位服务者"));
    }

    // ---------- 档期 ----------

    public Optional<SlotRow> slot(long id) {
        return db.sql("select * from service_slot where id = :id").param("id", id).query(SlotRow.class).optional();
    }

    public List<SlotRow> slots(long providerId, LocalDateTime from, LocalDateTime to) {
        return db.sql("select * from service_slot where provider_id = :p and starts_at >= :f and starts_at < :t order by starts_at")
                .param("p", providerId).param("f", from).param("t", to).query(SlotRow.class).list();
    }

    /** 可约的档期：未开始（恰好在开始时刻也不再可约）、空闲或锁已过期 */
    public List<SlotRow> freeSlots(ProviderRow provider, LocalDateTime from, LocalDateTime to, LocalDateTime now) {
        return db.sql("""
                        select * from service_slot where provider_id = :p and starts_at >= :f and starts_at < :t and starts_at > :now
                        and (status = 'OPEN' or (status = 'LOCKED' and lock_until <= :now)) order by starts_at""")
                .param("p", provider.id()).param("f", from).param("t", to).param("now", now).query(SlotRow.class).list().stream()
                .filter(slot -> provider.covers(slot.startsAt())).toList();
    }

    /**
     * 每位服务者最早可约的一档，一次查完，没有的不在里面。资质只会到期、不会中途开始，最早的一档不在有效期里，后面的也不在。
     */
    public Map<Long, LocalDateTime> nextSlots(List<ProviderRow> providers, LocalDateTime from, LocalDateTime to, LocalDateTime now) {
        if (providers.isEmpty()) return Map.of();
        Map<Long, LocalDateTime> first = new HashMap<>();
        db.sql("""
                        select provider_id, min(starts_at) as first_at from service_slot where provider_id in (:ids) and starts_at >= :f and starts_at < :t
                        and starts_at > :now and (status = 'OPEN' or (status = 'LOCKED' and lock_until <= :now)) group by provider_id""")
                .param("ids", providers.stream().map(ProviderRow::id).toList()).param("f", from).param("t", to).param("now", now)
                .query(rs -> {
                    first.put(rs.getLong("provider_id"), rs.getObject("first_at", LocalDateTime.class));
                });
        providers.stream().filter(p -> first.containsKey(p.id()) && !p.covers(first.get(p.id()))).forEach(p -> first.remove(p.id()));
        return first;
    }

    /** 与新档期（含前后 10 分钟缓冲）重叠的有效档期数 */
    public long overlapping(long providerId, LocalDateTime start, LocalDateTime end) {
        return db.sql("""
                        select count(*) from service_slot where provider_id = :p and status <> 'OFF'
                        and starts_at < :end and ends_at > :start""")
                .param("p", providerId).param("start", start.minus(ServiceRules.BUFFER)).param("end", end.plus(ServiceRules.BUFFER))
                .query(Long.class).single();
    }

    public long insertSlot(long providerId, LocalDateTime start, LocalDateTime end) {
        // 撤下的档期仍占有 (provider_id, starts_at) 唯一键。只复用已撤下的记录。
        int reopened = db.sql("""
                update service_slot set ends_at=:e, status='OPEN', booking_id=null, lock_until=null
                where provider_id=:p and starts_at=:s and status='OFF'""")
                .param("p",providerId).param("s",start).param("e",end).update();
        if (reopened == 1) return db.sql("select id from service_slot where provider_id=:p and starts_at=:s")
                .param("p",providerId).param("s",start).query(Long.class).single();
        var key = new GeneratedKeyHolder();
        db.sql("insert into service_slot (provider_id, starts_at, ends_at, status) values (:p, :s, :e, 'OPEN')")
                .param("p", providerId).param("s", start).param("e", end).update(key, "id");
        return key.getKey().longValue();
    }

    /** 锁档：只有 OPEN 或锁已过期的档期能被锁上。返回是否成功 */
    public boolean lockSlot(long slotId, long bookingId, LocalDateTime until, LocalDateTime now) {
        return db.sql("""
                        update service_slot set status = 'LOCKED', booking_id = :b, lock_until = :until
                        where id = :id and (status = 'OPEN' or (status = 'LOCKED' and lock_until <= :now))""")
                .param("b", bookingId).param("until", until).param("id", slotId).param("now", now).update() == 1;
    }

    /** 确认：锁仍属于本单且未过期（恰好在截止时刻视为过期） */
    public boolean bookLockedSlot(long slotId, long bookingId, LocalDateTime now) {
        return db.sql("""
                        update service_slot set status = 'BOOKED', lock_until = null
                        where id = :id and status = 'LOCKED' and booking_id = :b and lock_until > :now""")
                .param("id", slotId).param("b", bookingId).param("now", now).update() == 1;
    }

    /** 改期：新档直接记为本单已约 */
    public boolean bookFreeSlot(long slotId, long bookingId, LocalDateTime now) {
        return db.sql("""
                        update service_slot set status = 'BOOKED', booking_id = :b, lock_until = null
                        where id = :id and (status = 'OPEN' or (status = 'LOCKED' and lock_until <= :now))""")
                .param("b", bookingId).param("id", slotId).param("now", now).update() == 1;
    }

    /** 释放本单占用的档期。返回是否真的释放了 */
    public boolean releaseSlot(long slotId, long bookingId) {
        return db.sql("""
                        update service_slot set status = 'OPEN', booking_id = null, lock_until = null
                        where id = :id and booking_id = :b and status in ('LOCKED', 'BOOKED')""")
                .param("id", slotId).param("b", bookingId).update() == 1;
    }

    // ---------- 预约 ----------

    public Optional<BookingRow> booking(String code) {
        return db.sql("select " + BOOKING_COLUMNS + " from booking where code = :c").param("c", code).query(BookingRow.class).optional();
    }

    public Optional<BookingRow> booking(long id) {
        return db.sql("select " + BOOKING_COLUMNS + " from booking where id = :id").param("id", id).query(BookingRow.class).optional();
    }

    public BookingRow requireBooking(String code) {
        return booking(code).orElseThrow(() -> ApiException.notFound("BOOKING_NOT_FOUND", "找不到这个预约"));
    }

    /** 加行锁读取，用于付款确认等需要串行处理的地方 */
    public BookingRow lockBooking(long id) {
        return db.sql("select " + BOOKING_COLUMNS + " from booking where id = :id for update").param("id", id)
                .query(BookingRow.class).optional()
                .orElseThrow(() -> ApiException.notFound("BOOKING_NOT_FOUND", "找不到这个预约"));
    }

    public List<BookingRow> bookingsOfUser(long userId) {
        return db.sql("select " + BOOKING_COLUMNS + " from booking where user_id = :u order by starts_at desc limit 200")
                .param("u", userId).query(BookingRow.class).list();
    }

    public List<BookingRow> bookingsOfProvider(long providerId, LocalDateTime from) {
        return db.sql("select " + BOOKING_COLUMNS + """
                         from booking where provider_id = :p and ends_at >= :f
                        and status not in ('LOCKED', 'LOCK_EXPIRED', 'CONFIRMING') order by starts_at limit 200""")
                .param("p", providerId).param("f", from).query(BookingRow.class).list();
    }

    public List<BookingRow> bookingsByStatus(List<String> statuses) {
        return db.sql("select " + BOOKING_COLUMNS + " from booking where status in (:s) order by starts_at limit 500")
                .param("s", statuses).query(BookingRow.class).list();
    }

    public boolean setBookingStatus(long id, String from, String to, LocalDateTime now) {
        return db.sql("update booking set status = :to, updated_at = :now where id = :id and status = :from")
                .param("to", to).param("now", now).param("id", id).param("from", from).update() == 1;
    }

    // ---------- 订单 ----------

    public Optional<OrderRow> order(String orderNo) {
        return db.sql("select * from payment_order where order_no = :n").param("n", orderNo).query(OrderRow.class).optional();
    }

    public OrderRow lockOrder(String orderNo) {
        return db.sql("select * from payment_order where order_no = :n for update").param("n", orderNo).query(OrderRow.class)
                .optional().orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "找不到这个订单"));
    }

    public List<OrderRow> ordersOfBooking(long bookingId) {
        return db.sql("select * from payment_order where booking_id = :b order by id").param("b", bookingId).query(OrderRow.class).list();
    }

    public Optional<OrderRow> order(long id) {
        return db.sql("select * from payment_order where id = :id").param("id", id).query(OrderRow.class).optional();
    }

    public Optional<RefundRow> refund(String refundNo) {
        return db.sql("select * from refund where refund_no = :n").param("n", refundNo).query(RefundRow.class).optional();
    }

    public List<RefundRow> refundsOfOrder(long orderId) {
        return db.sql("select * from refund where order_id = :o order by id").param("o", orderId).query(RefundRow.class).list();
    }

    /** 本单最近一次付款。新付款只能在上一笔失败后发起，所以只有它能确认预约 */
    public Optional<OrderRow> latestOrder(long bookingId) {
        return db.sql("select * from payment_order where booking_id = :b order by id desc limit 1")
                .param("b", bookingId).query(OrderRow.class).optional();
    }

    public Optional<OrderRow> paidOrder(long bookingId) {
        return db.sql("select * from payment_order where booking_id = :b and status = 'PAID' order by id desc limit 1")
                .param("b", bookingId).query(OrderRow.class).optional();
    }
}
