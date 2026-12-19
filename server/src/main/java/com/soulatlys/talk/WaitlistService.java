package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 候补（PRD F09 候补和提醒）：只记录服务类型、会谈语言、方向、方式和日期范围。
 * 空位出现后按登记先后通知，通知不代表预约成功，不自动确认、不收款，最终以锁定成功为准。
 */
@Service
public class WaitlistService {

    public record Entry(long id, String kind, String lang, String direction, String mode, Long excludeId, String fromDate, String toDate, String status) {}

    private record Row(long id, long userId, String kind, String lang, String direction, String mode, Long excludeId, LocalDate fromDate, LocalDate toDate,
                       String status, LocalDateTime createdAt) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final NotificationService notifications;

    public WaitlistService(TalkStore store, Times times, Features features, NotificationService notifications) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.notifications = notifications;
    }

    @Transactional
    public Entry join(Viewer viewer, String kind, String lang, String direction, String mode, Long exclude, LocalDate from, LocalDate to) {
        features.requireServices();
        long userId = viewer.requireUser();
        var k = ProviderService.kind(kind);
        if (mode != null && !TalkStore.ProviderRow.supports(k, mode)) throw ApiException.badRequest("MODE_REQUIRED", "此服务不支持该方式");
        if (k == ServiceRules.Kind.COUNSELOR) mode = "VIDEO";
        if (Lang.fromTag(lang).isEmpty()) throw ApiException.badRequest("LANG_INVALID", "会谈语言不正确");
        if (direction != null && !ServiceRules.DIRECTIONS.contains(direction)) throw ApiException.badRequest("DIRECTION_INVALID", "方向不正确");
        var today = times.today();
        if (from == null || to == null || from.isBefore(today) || to.isBefore(from) || to.isAfter(today.plusDays(60))) {
            throw ApiException.badRequest("RANGE_INVALID", "日期范围不正确");
        }
        // 同一用户的重复点击串行化。先返回已有登记，再判断五条上限。
        store.db.sql("select id from app_user where id = :u for update").param("u", userId).query(Long.class).single();
        var active = mine(viewer);
        int open = 0;
        for (var row : active) {
            if (!"WAITING".equals(row.status())) continue;
            open++;
            if (java.util.Objects.equals(row.excludeId(), exclude) && kind.equals(row.kind()) && lang.equals(row.lang()) && java.util.Objects.equals(direction, row.direction())
                    && java.util.Objects.equals(mode, row.mode()) && from.toString().equals(row.fromDate())
                    && to.toString().equals(row.toDate())) return row;
        }
        if (open >= 5) throw ApiException.conflict("WAITLIST_FULL", "候补最多登记 5 条");
        store.db.sql("""
                        insert into waitlist (user_id, kind, lang, direction, mode, exclude_id, from_date, to_date, status, created_at)
                        values (:u, :k, :l, :d, :m, :e, :f, :t, 'WAITING', :now)""")
                .param("u", userId).param("k", kind).param("l", lang).param("d", direction).param("m", mode).param("e", exclude).param("f", from).param("t", to)
                .param("now", times.nowUtc()).update();
        return mine(viewer).getFirst();
    }

    @Transactional(readOnly = true)
    public List<Entry> mine(Viewer viewer) {
        long userId = viewer.requireUser();
        return store.db.sql("select * from waitlist where user_id = :u and status in ('WAITING', 'NOTIFIED') and to_date >= :today order by id desc")
                .param("u", userId).param("today", times.today()).query(Row.class).list().stream()
                .map(r -> new Entry(r.id(), r.kind(), r.lang(), r.direction(), "COUNSELOR".equals(r.kind()) ? "VIDEO" : r.mode(), r.excludeId(), r.fromDate().toString(), r.toDate().toString(), r.status()))
                .toList();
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
        var slot = store.slot(slotId).orElse(null);
        if (slot == null || !slot.free(times.nowUtc()) || !slot.startsAt().isAfter(times.nowUtc())) return;
        var provider = store.requireProvider(slot.providerId());
        if (!provider.sellable(times.today())) return;
        var date = Times.tokyoDate(slot.startsAt());
        var rows = store.db.sql("""
                        select * from waitlist where status = 'WAITING' and kind = :k and from_date <= :d and to_date >= :d
                        order by created_at, id""")
                .param("k", provider.kind()).param("d", date).query(Row.class).list();
        var now = times.nowUtc();
        for (var r : rows) {
            if (releasedBy != null && r.userId() == releasedBy) continue;
            if (r.excludeId() != null && r.excludeId() == provider.id()) continue;
            if (r.mode() != null && !provider.modeList().contains(r.mode())) continue;
            if (!provider.languageList().contains(r.lang())) continue;
            if (r.direction() != null && !provider.directionList().contains(r.direction())) continue;
            if (store.db.sql("update waitlist set status = 'NOTIFIED', notified_at = :t where id = :id and status = 'WAITING'")
                    .param("t", now).param("id", r.id()).update() == 1) {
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
