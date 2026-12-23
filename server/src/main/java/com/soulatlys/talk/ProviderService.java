package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Json;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.talk.TalkStore.ProviderRow;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 倾诉与咨询的列表、筛选和服务者详情（PRD F09）。
 * 匹配只用地区、会谈语言、方向和可约档期，不读取心事、牌面或测评答案。不设价格筛选。
 */
@Service
public class ProviderService {

    /** 预约开放的天数 */
    static final int BOOKABLE_DAYS = 14;

    public record Qualification(String name, String issuer, String verifiedOn) {}

    public record ProviderCard(long id, String kind, String name, String glyph, List<String> languages, List<String> modes,
                               List<String> directions, Qualification qualification, String trainingOn, String nextSlot,
                               int price, int minutes) {}

    public record Slot(long id, String startsAt) {}

    public record ProviderDetail(ProviderCard card, String bio, String bioLang, String limits, String limitsLang,
                                 boolean certifiedReply, List<Slot> slots, String terms) {}

    public record NewProvider(Long userId, ServiceRules.Kind kind, String name, List<String> languages, List<ServiceRules.Mode> modes,
                              List<String> directions, Map<String, String> bio, Map<String, String> limits,
                              String qualification, String issuer, LocalDate verifiedOn, LocalDate expiresOn,
                              LocalDate trainingOn, LocalDate supervisionDue, boolean certifiedReply) {}

    private final TalkStore store;
    private final Times times;
    private final Features features;
    private final WaitlistService waitlist;

    public ProviderService(TalkStore store, Times times, Features features, WaitlistService waitlist) {
        this.store = store;
        this.times = times;
        this.features = features;
        this.waitlist = waitlist;
    }

    @Transactional(readOnly = true)
    public List<ProviderCard> search(String kind, String lang, String direction, String from, String to) {
        return matches(kind, lang, direction, from, to, null, null).providers();
    }

    public record Matches(List<ProviderCard> providers, String availability) {}

    @Transactional(readOnly = true)
    public Matches matches(String kind, String lang, String direction, String from, String to, String mode, Long exclude) {
        features.requireServices();
        var k = kind(kind);
        if (lang != null && Lang.fromTag(lang).isEmpty()) throw ApiException.badRequest("LANG_INVALID", "会谈语言不正确");
        if (mode != null && !ProviderRow.supports(k, mode)) throw ApiException.badRequest("MODE_REQUIRED", "此服务不支持该方式");
        if (direction != null && !ServiceRules.DIRECTIONS.contains(direction)) throw ApiException.badRequest("DIRECTION_INVALID", "方向不正确");
        var now = times.nowUtc();
        LocalDateTime f = from == null ? now : max(now, Times.parseUtc(from));
        LocalDateTime t = to == null ? now.plusDays(BOOKABLE_DAYS) : min(now.plusDays(BOOKABLE_DAYS), Times.parseUtc(to));
        var today = times.today();
        var eligible = store.providers().stream()
                .filter(p -> exclude == null || p.id() != exclude)
                .filter(p -> mode == null || p.modeList().contains(mode))
                .filter(p -> p.kindEnum() == k && p.sellable(today))
                .filter(p -> lang == null || p.languageList().contains(lang))
                .filter(p -> direction == null || p.directionList().contains(direction))
                .toList();
        var cards = eligible.stream()
                .map(p -> card(p, store.freeSlots(p, f, t, now).stream().findFirst().map(s -> Times.iso(s.startsAt())).orElse(null)))
                .filter(c -> c.nextSlot() != null)
                .sorted(Comparator.comparing(ProviderCard::nextSlot).thenComparingLong(ProviderCard::id))
                .toList();
        return new Matches(cards, !cards.isEmpty() ? "AVAILABLE" : eligible.isEmpty() ? "NO_PROVIDER" : "NO_SLOT");
    }

    @Transactional(readOnly = true)
    public ProviderDetail detail(long id, Lang lang) {
        features.requireServices();
        var p = store.requireProvider(id);
        if (!p.sellable(times.today())) throw ApiException.notFound("PROVIDER_UNAVAILABLE", "这位服务者暂时不可预约");
        var now = times.nowUtc();
        var slots = store.freeSlots(p, now, now.plusDays(BOOKABLE_DAYS), now).stream()
                .map(s -> new Slot(s.id(), Times.iso(s.startsAt()))).toList();
        var card = card(p, slots.isEmpty() ? null : slots.getFirst().startsAt());
        var bio = pick(Json.stringMap(p.bio()), lang);
        var limits = pick(Json.stringMap(p.limits()), lang);
        return new ProviderDetail(card, bio.map(Map.Entry::getValue).orElse(""), bio.map(Map.Entry::getKey).orElse(null),
                limits.map(Map.Entry::getValue).orElse(""), limits.map(Map.Entry::getKey).orElse(null),
                p.certifiedReply() && p.kindEnum() == ServiceRules.Kind.COUNSELOR, slots, ServiceRules.TERMS);
    }

    /** 简介是服务者本人写的，优先用界面语言；没有时用第一种，并标出原文语言 */
    private static Optional<Map.Entry<String, String>> pick(Map<String, String> texts, Lang lang) {
        if (texts.containsKey(lang.tag())) return Optional.of(Map.entry(lang.tag(), texts.get(lang.tag())));
        return texts.entrySet().stream().findFirst();
    }

    ProviderCard card(ProviderRow p, String nextSlot) {
        var k = p.kindEnum();
        Qualification q = k == ServiceRules.Kind.COUNSELOR
                ? new Qualification(p.qualification(), p.issuer(), Objects.toString(p.verifiedOn(), null))
                : null;
        return new ProviderCard(p.id(), p.kind(), p.name(), p.name().substring(0, 1), p.languageList(), p.modeList(),
                p.directionList(), q, k == ServiceRules.Kind.LISTENER ? Objects.toString(p.trainingOn(), null) : null,
                nextSlot, k.price, k.minutes);
    }

    static ServiceRules.Kind kind(String kind) {
        try {
            return ServiceRules.Kind.valueOf(kind);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw ApiException.badRequest("KIND_INVALID", "服务类型不正确");
        }
    }

    // ---------- 服务者与排班的写入：工作台和演示数据共用 ----------

    @Transactional
    public long create(NewProvider n) {
        var key = new GeneratedKeyHolder();
        store.db.sql("""
                        insert into provider (user_id, kind, name, region, languages, modes, directions, bio, limits, qualification, issuer,
                        verified_on, expires_on, training_on, supervision_due, certified_reply, status, created_at)
                        values (:u, :k, :n, 'JP', :l, :m, :d, :bio, :lim, :q, :i, :v, :e, :tr, :s, :c, 'ACTIVE', :t)""")
                .param("u", n.userId()).param("k", n.kind().name()).param("n", n.name())
                .param("l", String.join(",", n.languages()))
                .param("m", String.join(",", n.modes().stream().map(Enum::name).toList()))
                .param("d", String.join(",", n.directions()))
                .param("bio", Json.write(n.bio())).param("lim", Json.write(n.limits()))
                .param("q", n.qualification()).param("i", n.issuer()).param("v", n.verifiedOn()).param("e", n.expiresOn())
                .param("tr", n.trainingOn()).param("s", n.supervisionDue()).param("c", n.certifiedReply()).param("t", times.nowUtc())
                .update(key, "id");
        return key.getKey().longValue();
    }

    public record Published(int created, List<String> skipped) {}

    /**
     * 发布档期（PRD F11 排班管理）：时长按服务类型；与已有档期（含前后 10 分钟缓冲）重叠的跳过。
     * 新档期会通知登记了候补的用户。
     */
    @Transactional
    public Published publish(long providerId, List<LocalDateTime> starts) {
        // 同一位服务者并发发布不同起点时，重叠检查也要串行。
        store.db.sql("select id from provider where id=:p for update").param("p",providerId).query(Long.class).optional();
        var p = store.requireProvider(providerId);
        var now = times.nowUtc();
        int created = 0;
        List<String> skipped = new java.util.ArrayList<>();
        for (var start : starts.stream().sorted().distinct().toList()) {
            var end = start.plusMinutes(p.kindEnum().minutes);
            if (!p.covers(start) || !start.isAfter(now) || start.isAfter(now.plusDays(60)) || start.getMinute() % 5 != 0
                    || store.overlapping(providerId, start, end) > 0) {
                skipped.add(Times.iso(start));
                continue;
            }
            long id = store.insertSlot(providerId, start, end);
            waitlist.onSlotFreed(id);
            created++;
        }
        return new Published(created, skipped);
    }

    private static LocalDateTime max(LocalDateTime a, LocalDateTime b) {
        return a.isAfter(b) ? a : b;
    }

    private static LocalDateTime min(LocalDateTime a, LocalDateTime b) {
        return a.isBefore(b) ? a : b;
    }
}
