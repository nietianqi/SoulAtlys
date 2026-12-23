package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.talk.TalkStore.BookingRow;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 我谈过的人：最近谈过的排在前面，带上最近的空档，可以按上次的语言和方式直接再约。
 * 最近一次评价是“不太适合”的不列出来。只给本人看，不告诉服务者。
 */
@Service
public class PeopleService {

    private static final int LIMIT = 10;
    private static final int SLOTS = 3;

    /** 已经约好的下一场 */
    public record Next(String code, String startsAt) {}

    /**
     * lang、mode、direction 是上次用的。slots 是照上次的语言和方式能直接约的最近几个空档；
     * 对方不再提供那种语言或方式时为空，但 card.nextSlot 还在，要到主页重新选。
     * waitId 有值表示正在等这个人的空档。
     */
    public record Person(ProviderService.ProviderCard card, boolean available, String lastAt, int times, String lang, String mode,
                         String direction, List<ProviderService.Slot> slots, Next next, Long waitId) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final ProviderService providers;
    private final WaitlistService waitlist;

    public PeopleService(TalkStore store, Times times, Features features, ProviderService providers, WaitlistService waitlist) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.providers = providers;
        this.waitlist = waitlist;
    }

    @Transactional(readOnly = true)
    public List<Person> mine(Viewer viewer) {
        features.requireServices();
        var bookings = store.bookingsOfUser(viewer.requireUser());
        var met = new LinkedHashMap<Long, List<BookingRow>>();
        bookings.stream().filter(PeopleService::talked)
                .forEach(b -> met.computeIfAbsent(b.providerId(), k -> new ArrayList<>()).add(b));
        var waiting = waitlist.waitingFor(viewer);
        return met.values().stream().filter(PeopleService::suits).limit(LIMIT)
                .map(list -> person(list, bookings, waiting.get(list.getFirst().providerId()))).toList();
    }

    private Person person(List<BookingRow> met, List<BookingRow> all, Long waitId) {
        var last = met.getFirst();
        var now = times.nowUtc();
        var p = store.requireProvider(last.providerId());
        boolean available = p.sellable(times.today());
        var free = available ? store.freeSlots(p, now, now.plusDays(ProviderService.BOOKABLE_DAYS), now) : List.<TalkStore.SlotRow>of();
        boolean same = p.languageList().contains(last.lang()) && p.modeList().contains(last.mode());
        var next = all.stream().filter(b -> b.providerId() == p.id() && BookingService.ACTIVE.contains(b.status()) && b.endsAt().isAfter(now))
                .min(Comparator.comparing(BookingRow::startsAt)).map(b -> new Next(b.code(), Times.iso(b.startsAt()))).orElse(null);
        return new Person(providers.card(p, free.isEmpty() ? null : Times.iso(free.getFirst().startsAt())), available,
                Times.iso(last.startsAt()), met.size(), last.lang(), last.mode(),
                p.directionList().contains(Objects.toString(last.direction(), "")) ? last.direction() : null,
                same ? free.stream().limit(SLOTS).map(s -> new ProviderService.Slot(s.id(), Times.iso(s.startsAt()))).toList() : List.of(),
                next, waitId);
    }

    /** 真的谈过：到点结束，双方都来了 */
    private static boolean talked(BookingRow b) {
        return "COMPLETED".equals(b.status()) && b.absentParty() == null && b.effectiveMinutes() != null && b.effectiveMinutes() > 0;
    }

    /** 按时间从新到旧，看最近一次给出的评价 */
    private static boolean suits(List<BookingRow> met) {
        return met.stream().map(BookingRow::fit).filter(Objects::nonNull).findFirst().filter("MISMATCH"::equals).isEmpty();
    }
}
