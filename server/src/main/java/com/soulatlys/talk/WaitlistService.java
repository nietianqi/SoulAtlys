package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 候补（PRD F09 候补和提醒）：只记录服务类型、会谈语言、方向、方式和日期范围，也可以只等某一位。
 * 空位出现后按登记先后通知，通知不代表预约成功，不自动确认、不收款，最终以锁定成功为准。
 */
@Service
public class WaitlistService {

    public record Entry(long id, String kind, String lang, String direction, String mode, Long excludeId, String fromDate, String toDate, String status,
                        Long providerId, String providerName) {}

    /** 只等某一位时，有效这么多天 */
    static final int WAIT_DAYS = 30;

    /** 想等什么。providerId 有值时只等这一位 */
    private record Wish(String kind, String lang, String direction, String mode, Long excludeId, Long providerId, LocalDate from, LocalDate to) {}

    private record Row(long id, long userId, String kind, String lang, String direction, String mode, Long excludeId, LocalDate fromDate, LocalDate toDate,
                       String status, LocalDateTime createdAt, Long providerId) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final NotificationService notifications;

    private final org.springframework.beans.factory.ObjectProvider<PaymentChannel> channels;

    public WaitlistService(TalkStore store, Times times, Features features, NotificationService notifications,
                           org.springframework.beans.factory.ObjectProvider<PaymentChannel> channels) {
        this.channels = channels;
        this.store = store;
        this.times = times;
        this.features = features;
        this.notifications = notifications;
    }

    @Transactional
    public Entry join(Viewer viewer, String kind, String lang, String direction, String mode, Long exclude, LocalDate from, LocalDate to) {
        features.requireServices();
        viewer.requireUser();
        var k = ProviderService.kind(kind);
        if (mode != null && !TalkStore.ProviderRow.supports(k, mode)) throw ApiException.badRequest("MODE_REQUIRED", "此服务不支持该方式");
        if (k == ServiceRules.Kind.COUNSELOR) mode = "VIDEO";
        if (Lang.fromTag(lang).isEmpty()) throw ApiException.badRequest("LANG_INVALID", "会谈语言不正确");
        if (direction != null && !ServiceRules.DIRECTIONS.contains(direction)) throw ApiException.badRequest("DIRECTION_INVALID", "方向不正确");
        var today = times.today();
        if (from == null || to == null || from.isBefore(today) || to.isBefore(from) || to.isAfter(today.plusDays(60))) {
            throw ApiException.badRequest("RANGE_INVALID", "日期范围不正确");
        }
        return add(viewer, new Wish(kind, lang, direction, mode, exclude, null, from, to));
    }

    /** 只等这一位：以后 30 天里一有空档就通知。语言和方式照上次的，对方不再提供就不能等 */
    @Transactional
    public Entry joinFor(Viewer viewer, long providerId, String lang, String mode) {
        features.requireServices();
        viewer.requireUser();
        var today = times.today();
        var p = store.requireProvider(providerId);
        if (!p.sellable(today)) throw ApiException.conflict("PROVIDER_UNAVAILABLE", "这位服务者暂时不可预约");
        if (lang == null || !p.languageList().contains(lang)) throw ApiException.badRequest("LANG_REQUIRED", "请选择会谈语言");
        if (mode == null || !p.modeList().contains(mode)) throw ApiException.badRequest("MODE_REQUIRED", "请选择会谈方式");
        return add(viewer, new Wish(p.kind(), lang, null, mode, null, p.id(), today, today.plusDays(WAIT_DAYS)));
    }

    private Entry add(Viewer viewer, Wish w) {
        long userId = viewer.requireUser();
        // 同一用户的重复点击串行化。先返回已有登记，再判断五条上限。
        store.db.sql("select id from app_user where id = :u for update").param("u", userId).query(Long.class).single();
        var active = mine(viewer);
        int open = 0;
        for (var row : active) {
            if (!"WAITING".equals(row.status())) continue;
            open++;
            // 只等某一位的不看日期：隔几天再点也还是同一条
            if (Objects.equals(row.providerId(), w.providerId()) && Objects.equals(row.excludeId(), w.excludeId()) && w.kind().equals(row.kind())
                    && w.lang().equals(row.lang()) && Objects.equals(w.direction(), row.direction()) && Objects.equals(w.mode(), row.mode())
                    && (w.providerId() != null || (w.from().toString().equals(row.fromDate()) && w.to().toString().equals(row.toDate())))) return row;
        }
        if (open >= 5) throw ApiException.conflict("WAITLIST_FULL", "候补最多登记 5 条");
        store.db.sql("""
                        insert into waitlist (user_id, kind, lang, direction, mode, exclude_id, provider_id, from_date, to_date, status, created_at)
                        values (:u, :k, :l, :d, :m, :e, :p, :f, :t, 'WAITING', :now)""")
                .param("u", userId).param("k", w.kind()).param("l", w.lang()).param("d", w.direction()).param("m", w.mode())
                .param("e", w.excludeId()).param("p", w.providerId()).param("f", w.from()).param("t", w.to())
                .param("now", times.nowUtc()).update();
        return mine(viewer).getFirst();
    }

    @Transactional(readOnly = true)
    public List<Entry> mine(Viewer viewer) {
        long userId = viewer.requireUser();
        return store.db.sql("select * from waitlist where user_id = :u and status in ('WAITING', 'NOTIFIED') and to_date >= :today order by id desc")
                .param("u", userId).param("today", times.today()).query(Row.class).list().stream()
                .map(r -> new Entry(r.id(), r.kind(), r.lang(), r.direction(), "COUNSELOR".equals(r.kind()) ? "VIDEO" : r.mode(), r.excludeId(), r.fromDate().toString(), r.toDate().toString(), r.status(),
                        r.providerId(), r.providerId() == null ? null : store.provider(r.providerId()).map(TalkStore.ProviderRow::name).orElse(null)))
                .toList();
    }

    /** 正在单独等哪几位：服务者编号对应候补编号 */
    Map<Long, Long> waitingFor(Viewer viewer) {
        var out = new HashMap<Long, Long>();
        mine(viewer).stream().filter(e -> e.providerId() != null && "WAITING".equals(e.status())).forEach(e -> out.put(e.providerId(), e.id()));
        return out;
    }

    /** 用户自行撤销 */
    @Transactional
    public void cancel(Viewer viewer, long id) {
        long userId = viewer.requireUser();
        store.db.sql("update waitlist set status = 'CANCELLED' where id = :id and user_id = :u").param("id", id).param("u", userId).update();
    }

    /** 档期变为可约（新发布、取消、锁过期、改期释放）时，通知登记范围内的候补 */
    @Transactional
    public void onSlotFreed(long slotId) {
        onSlotFreed(slotId, null);
    }

    /** 同上；releasedBy 是刚取消或改走这个档期的用户，不通知本人 */
    @Transactional
    public void onSlotFreed(long slotId, Long releasedBy) {
        var channel = channels.getIfAvailable();
        if (channel == null || !channel.salesEnabled()) return;
        var slot = store.slot(slotId).orElse(null);
        if (slot == null || !slot.free(times.nowUtc()) || !slot.startsAt().isAfter(times.nowUtc())) return;
        var provider = store.requireProvider(slot.providerId());
        if (!provider.sellable(times.today()) || !provider.covers(slot.startsAt())) return;
        if (!channel.local() && !slot.startsAt().isAfter(times.nowUtc().plus(PaymentSync.CLOSE_BEFORE))) return;
        var date = Times.tokyoDate(slot.startsAt());
        var rows = store.db.sql("""
                        select * from waitlist where status = 'WAITING' and kind = :k and from_date <= :d and to_date >= :d
                        order by created_at, id""")
                .param("k", provider.kind()).param("d", date).query(Row.class).list();
        var now = times.nowUtc();
        // 同一个人既按条件等、又单独等这一位时，两条都算通知过，但只发一次
        var told = new HashSet<Long>();
        for (var r : rows) {
            if (java.util.Objects.equals(provider.userId(), r.userId())) continue;
            if (releasedBy != null && r.userId() == releasedBy) continue;
            if (r.excludeId() != null && r.excludeId() == provider.id()) continue;
            if (r.providerId() != null && r.providerId() != provider.id()) continue;
            if (r.mode() != null && !provider.modeList().contains(r.mode())) continue;
            if (!provider.languageList().contains(r.lang())) continue;
            if (r.direction() != null && !provider.directionList().contains(r.direction())) continue;
            if (store.db.sql("update waitlist set status = 'NOTIFIED', notified_at = :t where id = :id and status = 'WAITING'")
                    .param("t", now).param("id", r.id()).update() == 1 && told.add(r.userId())) {
                notifications.send(r.userId(), "WAITLIST_OPEN", Map.of("kind", r.kind(), "lang", r.lang(), "at", Times.iso(slot.startsAt())),
                        "/talk/p/" + provider.id(), true);
            }
        }
    }

    /** 仅在预约真正生效或改期成功后停止相同条件的通知，锁位不影响候补。 */
    @Transactional
    public void fulfilled(TalkStore.BookingRow b) {
        store.db.sql("""
                update waitlist set status = 'FULFILLED' where user_id = :u and kind = :k and lang = :l
                and status in ('WAITING','NOTIFIED') and (mode is null or mode = :m) and (exclude_id is null or exclude_id <> :p)
                and (provider_id is null or provider_id = :p)
                and (direction is null or direction = :d) and from_date <= :day and to_date >= :day""")
                .param("u", b.userId()).param("k", b.kind()).param("l", b.lang()).param("m", b.mode())
                .param("d", b.direction()).param("p", b.providerId()).param("day", Times.tokyoDate(b.startsAt())).update();
    }

    /** 范围已过的候补标为过期 */
    @Transactional
    public void expire() {
        store.db.sql("update waitlist set status = 'EXPIRED' where status in ('WAITING', 'NOTIFIED') and to_date < :d")
                .param("d", times.today()).update();
    }
}
