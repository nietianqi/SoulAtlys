package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Content.TarotCardDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.safety.SafetyService;
import com.soulatlys.tarot.Spread.Period;
import com.soulatlys.tarot.TarotService.Card;
import com.soulatlys.unlock.Item;
import com.soulatlys.unlock.Unlocks;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.IntStream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 塔罗牌阵。一个牌阵在一个周期里只有一副牌，付费、看广告或开会员都不能重抽，免得反复抽到满意为止。
 * 抽一次任何一个牌阵用掉一次解锁，会员不用。抽过的一直能看，会员到期也不收回。
 * 有没有抽过记在 spread_use 里，和可以删除的抽牌记录分开：删了记录，这个周期也不能再抽。
 */
@Service
public class SpreadService {

    static final int MAX_QUESTION = 200;
    /** 历史一次最多列出这么多副 */
    private static final int LIST_LIMIT = 200;
    static final List<Integer> SPANS = List.of(7, 30, 90, 365);

    /** 牌阵列表里的一项。id 是这个周期里已经抽过的那一副；used 表示抽过了但记录已经删掉 */
    public record Brief(String code, String group, String period, int size, String title, String lead, Long id, boolean used) {}

    /**
     * 一个位置和放在上面的牌。text 是这张牌在这个位置上说的话；kind 说明它取自哪一段（见 Spread）。
     * 逆位时 text 改为“用过头或卡住时要留意的地方”，turn 是可以往哪里转回来。
     */
    public record Place(String name, String ask, Card card, boolean reversed, String kind, String text, String turn) {}

    /**
     * sample 是固定示例；eligible 表示现在就能抽自己的（会员，或者有付费、看广告换来的一次）。
     * next 只在“抽过了但记录已经删掉”时有，是可以再抽的那一天
     */
    public record View(Long id, String code, String title, String lead, String period, String start, String end, boolean sample, boolean eligible, String next,
                       String deck, boolean reversals, String question, String createdAt, List<Place> places, List<String> combo, String close) {}

    public record Tag(int number, String name, boolean reversed) {}

    /** 抽过的一副，列表里用 */
    public record Past(long id, String code, String title, String start, String createdAt, String question, List<Tag> cards) {}

    public record Count(int number, String name, String keyword, int times) {}

    /** 一段时间里的回顾：只数抽过的牌，不评价准不准 */
    public record Archive(int days, int cards, List<Count> top, Map<String, Integer> suits, Map<String, Integer> topics) {}

    private record Row(long id, String spread, LocalDate startDate, String deck, boolean reversals, String cards, String question, LocalDateTime createdAt) {}

    private record Pick(int number, boolean reversed) {
        @Override
        public String toString() {
            return number + (reversed ? "r" : "");
        }
    }

    private static final String FIELDS = "select id, spread, start_date, deck, reversals, cards, question, created_at from spread_draw ";
    private static final List<String> SUITS = List.of("WANDS", "CUPS", "SWORDS", "PENTACLES");

    private final JdbcClient db;
    private final ContentService content;
    private final Times times;
    private final AppProperties props;
    private final Membership membership;
    private final Unlocks unlocks;
    private final SafetyService safety;

    public SpreadService(JdbcClient db, ContentService content, Times times, AppProperties props, Membership membership, Unlocks unlocks, SafetyService safety) {
        this.db = db;
        this.content = content;
        this.times = times;
        this.props = props;
        this.membership = membership;
        this.unlocks = unlocks;
        this.safety = safety;
    }

    private void requireOpen() {
        if (props.stage() < 4) throw ApiException.notFound("FEATURE_CLOSED", "塔罗牌阵尚未开放");
    }

    static Spread spread(String code) {
        return Arrays.stream(Spread.values()).filter(s -> s.name().equalsIgnoreCase(code)).findFirst()
                .orElseThrow(() -> ApiException.notFound("SPREAD_NOT_FOUND", "没有这个牌阵"));
    }

    // ---------- 看 ----------

    @Transactional(readOnly = true)
    public List<Brief> list(Viewer viewer, Lang lang) {
        requireOpen();
        var mine = new EnumMap<Spread, Long>(Spread.class);
        var gone = new HashSet<String>();
        if (viewer.loggedIn()) {
            var today = times.today();
            var oldest = Arrays.stream(Spread.values()).map(s -> s.period.oldest(today)).min(LocalDate::compareTo).orElse(today);
            db.sql(FIELDS + "where user_id = :u and start_date >= :from order by start_date desc").param("u", viewer.userId()).param("from", oldest)
                    .query(Row.class).list().forEach(r -> {
                        var s = Spread.valueOf(r.spread());
                        if (!r.startDate().isBefore(s.period.oldest(today))) mine.putIfAbsent(s, r.id());
                    });
            gone.addAll(db.sql("select spread from spread_use where user_id = :u and until_date >= :d").param("u", viewer.userId()).param("d", today)
                    .query(String.class).list());
        }
        return Arrays.stream(Spread.values()).map(s -> {
            var text = content.spread(s.name(), lang);
            boolean used = !mine.containsKey(s) && gone.contains(s.name());
            return new Brief(s.name(), s.group.name(), s.period.name(), s.size(), text.title(), text.lead(), mine.get(s), used);
        }).toList();
    }

    @Transactional(readOnly = true)
    public View view(Viewer viewer, String code, Lang lang) {
        requireOpen();
        var s = spread(code);
        if (!viewer.loggedIn()) return sample(s, false, null, lang);
        long u = viewer.userId();
        var drawn = current(u, s);
        if (drawn.isPresent()) return build(s, drawn.get(), lang);
        var used = used(u, s);
        if (used.isPresent()) return sample(s, false, used.get().plusDays(1), lang);
        return sample(s, membership.access(u) != null || unlocks.credits(u, Item.SPREAD) > 0, null, lang);
    }

    /** 这个周期已经抽过的话，周期的最后一天 */
    private java.util.Optional<LocalDate> used(long u, Spread s) {
        return db.sql("select until_date from spread_use where user_id = :u and spread = :s and until_date >= :d")
                .param("u", u).param("s", s.name()).param("d", times.today()).query(LocalDate.class).optional();
    }

    private java.util.Optional<Row> current(long u, Spread s) {
        return db.sql(FIELDS + "where user_id = :u and spread = :s and start_date >= :from order by start_date desc limit 1")
                .param("u", u).param("s", s.name()).param("from", s.period.oldest(times.today())).query(Row.class).optional();
    }

    // ---------- 抽 ----------

    @Transactional
    public View draw(Viewer viewer, String code, String deck, boolean reversals, String question, Lang lang) {
        requireOpen();
        var s = spread(code);
        long u = viewer.requireUser();
        membership.lock(u);
        var drawn = current(u, s);
        // 这个周期已经抽过就原样返回，不再扣一次
        if (drawn.isPresent()) return build(s, drawn.get(), lang);
        // 抽过又删掉了记录：不能重抽，也不扣次数
        if (used(u, s).isPresent()) throw ApiException.conflict("SPREAD_USED", "这个周期已经抽过这个牌阵了");
        boolean majors = "MAJOR".equals(deck);
        if (!majors && !"FULL".equals(deck)) throw ApiException.badRequest("DECK_INVALID", "请选择全部的牌或只用大牌");
        String asked = question == null || question.isBlank() ? null : question.strip();
        if (asked != null && asked.length() > MAX_QUESTION) throw ApiException.badRequest("QUESTION_TOO_LONG", "最多写 " + MAX_QUESTION + " 字");
        // 命中求助词时先给求助资源，不抽牌，也不扣次数
        if (safety.crisis(asked)) throw ApiException.badRequest("HELP", "请先联系身边的人或当地的求助电话");
        if (membership.access(u) == null && unlocks.take(u, Item.SPREAD) == null) throw Unlocks.locked();
        var start = s.period.start(times.today());
        var picks = deal(u + "|" + s + "|" + start, s.size(), majors, reversals);
        db.sql("""
                        insert into spread_draw (user_id, spread, start_date, deck, reversals, cards, question, created_at)
                        values (:u, :s, :d, :deck, :r, :c, :q, :now)""")
                .param("u", u).param("s", s.name()).param("d", start).param("deck", majors ? "MAJOR" : "FULL").param("r", reversals)
                .param("c", String.join(",", picks.stream().map(Pick::toString).toList())).param("q", asked).param("now", times.nowUtc()).update();
        db.sql("delete from spread_use where user_id = :u and spread = :s").param("u", u).param("s", s.name()).update();
        db.sql("insert into spread_use (user_id, spread, until_date) values (:u, :s, :d)")
                .param("u", u).param("s", s.name()).param("d", s.period.end(start)).update();
        return build(s, current(u, s).orElseThrow(), lang);
    }

    /** 牌由 seed 决定，不重复。开了逆位时大约三张里有一张是逆位 */
    private static List<Pick> deal(String seed, int n, boolean majors, boolean reversals) {
        var pool = new ArrayList<>(IntStream.range(0, majors ? ContentService.MAJORS : 78).boxed().toList());
        return IntStream.range(0, n)
                .mapToObj(i -> new Pick(pool.remove(Hashes.pick(seed + "|" + i, pool.size())), reversals && Hashes.pick(seed + "|r|" + i, 3) == 0))
                .toList();
    }

    private static List<Pick> parse(String cards) {
        return Arrays.stream(cards.split(",")).map(c -> new Pick(Integer.parseInt(c.replace("r", "")), c.endsWith("r"))).toList();
    }

    // ---------- 历史 ----------

    @Transactional(readOnly = true)
    public List<Past> history(Viewer viewer, Lang lang) {
        var deck = content.tarot(lang);
        return db.sql(FIELDS + "where user_id = :u order by created_at desc, id desc limit " + LIST_LIMIT)
                .param("u", viewer.requireUser()).query(Row.class).list().stream()
                .map(r -> new Past(r.id(), r.spread(), content.spread(r.spread(), lang).title(), r.startDate().toString(), Times.iso(r.createdAt()), r.question(),
                        parse(r.cards()).stream().map(p -> new Tag(p.number(), deck.get(p.number()).name(), p.reversed())).toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public View past(Viewer viewer, long id, Lang lang) {
        var r = db.sql(FIELDS + "where id = :id and user_id = :u").param("id", id).param("u", viewer.requireUser()).query(Row.class).optional()
                .orElseThrow(() -> ApiException.notFound("DRAW_NOT_FOUND", "找不到这次抽牌"));
        return build(spread(r.spread()), r, lang);
    }

    /** 只删记录。这个周期抽过，另外记在 spread_use */
    @Transactional
    public void delete(Viewer viewer, long id) {
        db.sql("delete from spread_draw where id = :id and user_id = :u").param("id", id).param("u", viewer.requireUser()).update();
    }

    /** 周期过了，抽过的标记就没有用了 */
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 80_000)
    @Transactional
    public void purgeUses() {
        db.sql("delete from spread_use where until_date < :d").param("d", times.today()).update();
    }

    /** 收进牌历的每日一牌、问过的事和牌阵放在一起数。没有收进牌历的每日一牌不算 */
    @Transactional(readOnly = true)
    public Archive archive(Viewer viewer, int days, Lang lang) {
        long u = viewer.requireUser();
        if (!SPANS.contains(days)) throw ApiException.badRequest("DAYS_INVALID", "请选择 7、30、90 或 365 天");
        var from = times.today().minusDays(days - 1L);
        var deck = content.tarot(lang);
        var numbers = new HashMap<String, Integer>();
        deck.forEach(c -> numbers.put(c.code(), c.number()));
        var seen = new ArrayList<Integer>();
        var topics = new LinkedHashMap<String, Integer>();
        for (String t : List.of("DAILY", "LOVE", "PEOPLE", "WORK", "SELF")) topics.put(t, 0);
        for (String code : db.sql("select card_code from tarot_saved where user_id = :u and tokyo_date >= :d").param("u", u).param("d", from).query(String.class).list()) {
            seen.add(numbers.get(code));
            topics.merge("DAILY", 1, Integer::sum);
        }
        db.sql("select m.scene, c.card_code from matter_card c join matter m on m.id = c.matter_id where m.user_id = :u and c.tokyo_date >= :d")
                .param("u", u).param("d", from).query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).list().forEach(x -> {
                    seen.add(numbers.get(x[1]));
                    topics.merge(switch (x[0]) {
                        case "JOB", "STUDY" -> "WORK";
                        case "PEOPLE" -> "PEOPLE";
                        case "UNSURE" -> "SELF";
                        default -> "LOVE";
                    }, 1, Integer::sum);
                });
        for (var r : db.sql(FIELDS + "where user_id = :u and created_at >= :d").param("u", u).param("d", Times.tokyoStartUtc(from)).query(Row.class).list()) {
            parse(r.cards()).forEach(p -> seen.add(p.number()));
            topics.merge(switch (spread(r.spread()).group) {
                case LOVE -> "LOVE";
                case LIFE -> "WORK";
                case SELF -> "SELF";
                case DAILY -> "DAILY";
            }, 1, Integer::sum);
        }
        var counts = new HashMap<Integer, Integer>();
        var suits = new LinkedHashMap<String, Integer>();
        suits.put("MAJOR", 0);
        SUITS.forEach(x -> suits.put(x, 0));
        for (int n : seen) {
            counts.merge(n, 1, Integer::sum);
            suits.merge(suit(n), 1, Integer::sum);
        }
        var top = counts.entrySet().stream().filter(e -> e.getValue() > 1)
                .sorted(Comparator.<Map.Entry<Integer, Integer>>comparingInt(e -> -e.getValue()).thenComparing(Map.Entry::getKey)).limit(5)
                .map(e -> new Count(e.getKey(), deck.get(e.getKey()).name(), deck.get(e.getKey()).keyword(), e.getValue())).toList();
        return new Archive(days, seen.size(), top, suits, topics);
    }

    // ---------- 组成一页 ----------

    private View sample(Spread s, boolean eligible, LocalDate next, Lang lang) {
        // “现状·感受·下一步”的示例一直用这三张，换掉的话以前的截图和说明就对不上了
        var picks = s == Spread.NOW ? parse("17,6,14") : deal("sample|" + s, s.size(), false, false);
        return build(s, null, s.period.start(times.today()), "FULL", false, picks, null, null, eligible, next, lang);
    }

    private View build(Spread s, Row r, Lang lang) {
        return build(s, r.id(), r.startDate(), r.deck(), r.reversals(), parse(r.cards()), r.question(), Times.iso(r.createdAt()), true, null, lang);
    }

    private View build(Spread s, Long id, LocalDate start, String deck, boolean reversals, List<Pick> picks, String question, String at, boolean eligible, LocalDate next, Lang lang) {
        var text = content.spread(s.name(), lang);
        var cards = content.tarot(lang);
        var places = new ArrayList<Place>();
        for (int i = 0; i < picks.size(); i++) {
            var p = picks.get(i);
            var card = cards.get(p.number());
            var kind = s.places.get(i);
            var position = text.positions().get(s.period == Period.DAY ? i : 0);
            String upright = words(card, kind);
            places.add(new Place(name(s, start, i, position.name(), lang), position.ask(), Card.of(card), p.reversed(), kind.name(),
                    p.reversed() ? card.watch() : upright, !p.reversed() ? null : kind == Spread.Text.WATCH ? card.act() : upright));
        }
        return new View(id, s.name(), text.title(), text.lead(), s.period.name(), start.toString(), s.period.end(start).toString(), id == null, eligible, next == null ? null : next.toString(),
                deck, reversals, question, at, places, combo(s, picks, places, "MAJOR".equals(deck), lang), text.close());
    }

    private static String words(TarotCardDef card, Spread.Text kind) {
        return switch (kind) {
            case MEANING -> card.meaning();
            case WATCH -> card.watch();
            case ACT -> card.act();
            default -> card.themes().get(kind.theme().name());
        };
    }

    /** 每周写星期几，年度写月份 */
    private static String name(Spread s, LocalDate start, int i, String name, Lang lang) {
        var locale = Locale.forLanguageTag(lang.tag());
        return switch (s.period) {
            case DAY -> name;
            case WEEK -> start.plusDays(i).getDayOfWeek().getDisplayName(TextStyle.FULL_STANDALONE, locale);
            case YEAR -> start.plusMonths(i).getMonth().getDisplayName(TextStyle.FULL_STANDALONE, locale);
        };
    }

    static String suit(int number) {
        return number < ContentService.MAJORS ? "MAJOR" : SUITS.get((number - ContentService.MAJORS) / 14);
    }

    /** 小牌在自己牌组里的位置：0–9 是王牌到十，10–13 是宫廷牌 */
    private static int rank(int number) {
        return (number - ContentService.MAJORS) % 14;
    }

    /** 把几张牌连起来看：先看整副偏向哪里，再看指定的两两组合 */
    private List<String> combo(Spread s, List<Pick> picks, List<Place> places, boolean majorsOnly, Lang lang) {
        var c = content.spreadCombo(lang);
        var out = new ArrayList<String>();
        int n = picks.size();
        var suits = new HashMap<String, Integer>();
        picks.forEach(p -> suits.merge(suit(p.number()), 1, Integer::sum));
        int majors = suits.getOrDefault("MAJOR", 0);
        // 只用大牌抽的时候，全是大牌说明不了什么
        if (!majorsOnly && majors >= 2 && majors * 2 >= n) out.add(c.majors().replace("{n}", "" + n).replace("{m}", "" + majors));
        if (majors == 0) out.add(c.minors());
        int most = SUITS.stream().mapToInt(x -> suits.getOrDefault(x, 0)).max().orElse(0);
        var lead = SUITS.stream().filter(x -> suits.getOrDefault(x, 0) == most).toList();
        if (most >= 2 && most * 5 >= n * 2 && lead.size() == 1) out.add(c.suits().get(lead.getFirst()).replace("{m}", "" + most));
        long courts = picks.stream().filter(p -> p.number() >= ContentService.MAJORS && rank(p.number()) >= 10).count();
        if (courts >= 2) out.add(c.courts().replace("{m}", "" + courts));
        var ranks = new HashMap<Integer, Integer>();
        picks.stream().filter(p -> p.number() >= ContentService.MAJORS && rank(p.number()) < 10).forEach(p -> ranks.merge(rank(p.number()), 1, Integer::sum));
        ranks.entrySet().stream().filter(e -> e.getValue() >= 2).max(Map.Entry.<Integer, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey(Comparator.reverseOrder())))
                .ifPresent(e -> out.add(c.number().replace("{m}", "" + e.getValue()).replace("{word}", c.numbers().get(e.getKey()))));
        long reversed = picks.stream().filter(Pick::reversed).count();
        if (reversed >= 2 && reversed * 5 >= n * 2) out.add(c.reversed().replace("{m}", "" + reversed));
        var used = new HashSet<String>();
        for (int[] pair : s.pairs) {
            var a = places.get(pair[0]);
            var b = places.get(pair[1]);
            String key = ContentService.cardPair(suit(picks.get(pair[0]).number()), suit(picks.get(pair[1]).number()));
            // 两组落在同样的牌组上时，同一句话不说两遍
            if (!used.add(key)) continue;
            out.add(c.pair().replace("{a}", a.name()).replace("{ca}", a.card().name()).replace("{b}", b.name()).replace("{cb}", b.card().name())
                    .replace("{text}", c.pairs().get(key)));
        }
        return out;
    }
}
