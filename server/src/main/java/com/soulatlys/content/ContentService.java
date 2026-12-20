package com.soulatlys.content;

import com.soulatlys.content.Content.AnswerDef;
import com.soulatlys.content.Content.LenormandCardDef;
import com.soulatlys.content.Content.LotDef;
import com.soulatlys.content.Content.MatchContent;
import com.soulatlys.content.Content.NumerologyDef;
import com.soulatlys.content.Content.Phrases;
import com.soulatlys.content.Content.Profile;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.Content.TarotCardDef;
import com.soulatlys.content.Content.ZodiacSignDef;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.MonthDay;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * 启动时读取内容文件并检查结构，有问题直接启动失败，避免上线残缺内容。
 * 占卜内容按语言各一套，每套都要和简体中文的编号、英文名、日期表一一对应，换语言时抽到的还是同一张牌。
 */
@Service
public class ContentService {

    /** 一种语言的全部占卜内容 */
    public record Divination(
            List<TarotCardDef> tarot,
            List<AnswerDef> answers,
            List<LenormandCardDef> lenormand,
            List<ZodiacSignDef> zodiac,
            List<NumerologyDef> numerology,
            MatchContent match,
            List<LotDef> lots,
            Phrases phrases,
            List<QuizDef> quizzes) {}

    /** 生命灵数的全部结果：1–9，以及中途保留的 11、22、33 */
    public static final Set<Integer> LIFE_PATH_NUMBERS = Set.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33);

    private static final Set<String> THEMES = Set.of("LOVE", "PEOPLE", "WORK", "SELF");

    /** 四个元素，按这个顺序组成配对的键（FIRE-EARTH，而不是 EARTH-FIRE） */
    public static final List<String> ELEMENTS = List.of("FIRE", "EARTH", "AIR", "WATER");

    /** 十二星座各自的元素（西洋占星的公版对应） */
    public static final Map<String, String> SIGN_ELEMENTS = Map.ofEntries(
            Map.entry("ARIES", "FIRE"), Map.entry("LEO", "FIRE"), Map.entry("SAGITTARIUS", "FIRE"),
            Map.entry("TAURUS", "EARTH"), Map.entry("VIRGO", "EARTH"), Map.entry("CAPRICORN", "EARTH"),
            Map.entry("GEMINI", "AIR"), Map.entry("LIBRA", "AIR"), Map.entry("AQUARIUS", "AIR"),
            Map.entry("CANCER", "WATER"), Map.entry("SCORPIO", "WATER"), Map.entry("PISCES", "WATER"));

    /** 签文的支数：24 个节气各一支 */
    public static final int LOT_COUNT = 24;

    private final Map<Lang, Divination> divination = new EnumMap<>(Lang.class);

    public ContentService() {
        JsonMapper mapper = JsonMapper.builder().build();
        for (Lang lang : Lang.values()) {
            String dir = "content/" + lang.tag() + "/";
            divination.put(lang, new Divination(
                    read(mapper, dir + "tarot.json", new TypeReference<>() {}),
                    read(mapper, dir + "answers.json", new TypeReference<>() {}),
                    read(mapper, dir + "lenormand.json", new TypeReference<>() {}),
                    read(mapper, dir + "zodiac.json", new TypeReference<>() {}),
                    read(mapper, dir + "numerology.json", new TypeReference<>() {}),
                    read(mapper, dir + "match.json", new TypeReference<>() {}),
                    read(mapper, dir + "lots.json", new TypeReference<>() {}),
                    read(mapper, dir + "phrases.json", new TypeReference<>() {}),
                    read(mapper, dir + "quizzes.json", new TypeReference<>() {})));
        }
        Divination base = divination.get(Lang.DEFAULT);
        divination.forEach((lang, d) -> {
            validateDivination(lang.tag(), d);
            validateQuizzes(lang.tag(), d.quizzes());
            if (lang != Lang.DEFAULT) {
                validateSameStructure(lang.tag(), base, d);
                validateSameQuizzes(lang.tag(), base.quizzes(), d.quizzes());
            }
        });
    }

    public List<TarotCardDef> tarot(Lang lang) {
        return deck(lang).subList(0, 22);
    }

    /** 图鉴使用全部牌。每日一牌及首版会员牌阵保留原 22 张牌的顺序。 */
    public List<TarotCardDef> deck(Lang lang) {
        return divination.get(lang).tarot();
    }

    public List<AnswerDef> answers(Lang lang) {
        return divination.get(lang).answers();
    }

    public List<LenormandCardDef> lenormand(Lang lang) {
        return divination.get(lang).lenormand();
    }

    public List<ZodiacSignDef> zodiac(Lang lang) {
        return divination.get(lang).zodiac();
    }

    public Phrases phrases(Lang lang) {
        return divination.get(lang).phrases();
    }

    public Optional<ZodiacSignDef> sign(String code, Lang lang) {
        return zodiac(lang).stream().filter(z -> z.code().equals(code)).findFirst();
    }

    /** 日期表各语言相同，按简体中文那套对应 */
    public ZodiacSignDef signFor(MonthDay day) {
        return zodiac(Lang.DEFAULT).stream().filter(z -> z.covers(day)).findFirst().orElseThrow();
    }

    public MatchContent match(Lang lang) {
        return divination.get(lang).match();
    }

    /** 两个元素组成的键，与顺序无关：pairKey("WATER", "FIRE") 为 FIRE-WATER */
    public static String pairKey(String a, String b) {
        return ELEMENTS.indexOf(a) <= ELEMENTS.indexOf(b) ? a + "-" + b : b + "-" + a;
    }

    public List<LotDef> lots(Lang lang) {
        return divination.get(lang).lots();
    }

    public Optional<NumerologyDef> lifePath(int number, Lang lang) {
        return divination.get(lang).numerology().stream().filter(n -> n.number() == number).findFirst();
    }

    public List<QuizDef> quizzes(Lang lang) {
        return divination.get(lang).quizzes();
    }

    public Optional<QuizDef> quiz(String slug, Lang lang) {
        return quizzes(lang).stream().filter(q -> q.slug().equals(slug)).findFirst();
    }

    private static <T> T read(JsonMapper mapper, String path, TypeReference<T> type) {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            return mapper.readValue(in, type);
        } catch (IOException e) {
            throw new IllegalStateException("读取内容文件失败：" + path, e);
        }
    }

    /** 七个方向（BRD B13），与 talk.ServiceRules.DIRECTIONS 相同 */
    static final List<String> AREAS = List.of("LOVE", "JAPAN_LIFE", "EMOTION", "FAMILY", "PEOPLE", "WORK", "SELF");

    private static void validateQuizzes(String where, List<QuizDef> quizzes) {
        for (QuizDef q : quizzes) {
            String at = where + " quiz " + q.slug();
            if (q.questions().size() != 6) throw new IllegalStateException(at + " 应为 6 题");
            if (!AREAS.contains(q.area())) throw new IllegalStateException(at + " 的 area 应为七个方向之一：" + AREAS);
            requireText(at, q.title(), q.direction(), q.topic(), q.glyph(), q.intro());
            for (var b : q.behaviors()) requireText(at + " " + b.key(), b.label());
            for (var question : q.questions()) {
                requireText(at + " " + question.id(), question.prompt());
                for (var option : question.options()) {
                    requireText(at + " " + question.id(), option.label());
                    q.behavior(option.behavior());
                }
            }
            for (var b : q.behaviors()) {
                var text = q.results().get(b.key());
                if (text == null) throw new IllegalStateException(at + " 缺少结果文案：" + b.key());
                requireText(at + " " + b.key(), text.observation(), text.condition(), text.tip());
            }
            if (q.tie() == null) throw new IllegalStateException(at + " 缺少并列结果文案");
            requirePlaceholders(at + " tie", q.tie().observation(), "{labels}");
            requireText(at + " tie", q.tie().condition(), q.tie().tip());
        }
    }

    /** 测评译文只换文字：题号、选项顺序和每个选项对应的做法必须一致，否则同一次作答在不同语言里会算出不同结果 */
    private static void validateSameQuizzes(String where, List<QuizDef> base, List<QuizDef> other) {
        sameKeys(where, "quizzes", base, other, q -> q.slug() + "|" + q.area() + "|" + q.version() + "|" + q.minutes() + "|" + q.open() + "|" + q.reviewer()
                + "|" + q.behaviors().stream().map(b -> b.key()).toList()
                + "|" + q.questions().stream()
                        .map(x -> x.id() + x.options().stream().map(o -> o.behavior()).toList())
                        .toList());
    }

    private static void validateDivination(String where, Divination d) {
        var tarot = d.tarot();
        if (tarot.size() != 78 || tarot.stream().map(TarotCardDef::code).distinct().count() != 78) throw new IllegalStateException(where + "/tarot.json 应为 78 张不重复的牌，实际 " + tarot.size());
        for (int i = 0; i < tarot.size(); i++) {
            var c = tarot.get(i);
            if (c.number() != i) throw new IllegalStateException(where + "/tarot.json 第 " + i + " 张的 number 不对");
            requireText(where + " tarot " + c.code(), c.name(), c.nameEn(), c.keyword(), c.meaning(), c.question());
        }

        if (d.answers().isEmpty()) throw new IllegalStateException(where + "/answers.json 为空");
        for (int i = 0; i < d.answers().size(); i++) {
            var a = d.answers().get(i);
            requireText(where + " answer " + i, a.answer(), a.followUp());
        }

        var lenormand = d.lenormand();
        if (lenormand.size() != 36) throw new IllegalStateException(where + "/lenormand.json 应为 36 张，实际 " + lenormand.size());
        for (int i = 0; i < lenormand.size(); i++) {
            var c = lenormand.get(i);
            if (c.number() != i + 1) throw new IllegalStateException(where + "/lenormand.json 第 " + (i + 1) + " 张的 number 不对");
            requireText(where + " lenormand " + c.number(), c.name(), c.nameEn(), c.topic(), c.hint(), c.question());
        }

        var zodiac = d.zodiac();
        if (zodiac.size() != 12) throw new IllegalStateException(where + "/zodiac.json 应为 12 个星座，实际 " + zodiac.size());
        zodiac.forEach(z -> {
            requireText(where + " zodiac " + z.code(), z.name(), z.nameEn());
            requireProfile(where + " zodiac " + z.code(), z.profile());
        });
        // 闰年的每一天都必须正好对应一个星座
        for (LocalDate day = LocalDate.of(2024, 1, 1); day.getYear() == 2024; day = day.plusDays(1)) {
            MonthDay md = MonthDay.from(day);
            long n = zodiac.stream().filter(z -> z.covers(md)).count();
            if (n != 1) throw new IllegalStateException(where + "/zodiac.json 日期表有误：" + md + " 对应 " + n + " 个星座");
        }

        var numerology = d.numerology();
        Set<Integer> numbers = numerology.stream().map(NumerologyDef::number).collect(Collectors.toSet());
        if (!numbers.equals(LIFE_PATH_NUMBERS) || numerology.size() != LIFE_PATH_NUMBERS.size()) {
            throw new IllegalStateException(where + "/numerology.json 应为 1–9、11、22、33，实际 " + numbers);
        }
        numerology.forEach(n -> {
            requireText(where + " numerology " + n.number(), n.title());
            requireProfile(where + " numerology " + n.number(), n.profile());
        });

        var match = d.match();
        if (match == null || match.elements() == null || !match.elements().keySet().equals(Set.copyOf(ELEMENTS))) {
            throw new IllegalStateException(where + "/match.json 的 elements 应正好有 " + ELEMENTS);
        }
        match.elements().forEach((element, name) -> requireText(where + " match.elements." + element, name));
        Set<String> pairKeys = new java.util.HashSet<>();
        for (String a : ELEMENTS) for (String b : ELEMENTS) pairKeys.add(pairKey(a, b));
        if (match.pairs() == null || !match.pairs().keySet().equals(pairKeys)) {
            throw new IllegalStateException(where + "/match.json 的 pairs 应正好有这 10 组：" + pairKeys);
        }
        match.pairs().forEach((key, t) -> {
            if (t == null) throw new IllegalStateException(where + " match.pairs." + key + " 为空");
            requireText(where + " match.pairs." + key, t.title(), t.rhythm(), t.friction(), t.tip());
        });
        zodiac.forEach(z -> {
            if (!SIGN_ELEMENTS.containsKey(z.code())) throw new IllegalStateException(where + "/zodiac.json 的 " + z.code() + " 没有对应的元素");
        });

        var lots = d.lots();
        if (lots == null || lots.size() != LOT_COUNT) {
            throw new IllegalStateException(where + "/lots.json 应为 " + LOT_COUNT + " 支签，实际 " + (lots == null ? 0 : lots.size()));
        }
        for (int i = 0; i < lots.size(); i++) {
            var lot = lots.get(i);
            if (lot.number() != i + 1) throw new IllegalStateException(where + "/lots.json 第 " + (i + 1) + " 支的 number 不对");
            requireText(where + " lot " + lot.number(), lot.term(), lot.verse(), lot.wish(), lot.people(), lot.work(), lot.step());
            if (!lot.verse().contains("\n")) throw new IllegalStateException(where + " lot " + lot.number() + " 的签诗应为两行");
        }

        Phrases p = d.phrases();
        if (p == null || p.tarotThemes() == null || !p.tarotThemes().keySet().equals(THEMES)) {
            throw new IllegalStateException(where + "/phrases.json 的 tarotThemes 应正好有 " + THEMES);
        }
        p.tarotThemes().forEach((theme, text) -> requirePlaceholders(where + " tarotThemes." + theme, text, "{kw}"));
        requirePlaceholders(where + " lenormandReading", p.lenormandReading(), "{topicName}", "{topic}", "{hintName}", "{hint}");
        requireText(where + " quizPreparing", p.quizPreparing());
        requirePlaceholders(where + " quizLabel", p.quizLabel(), "{label}");
        if (p.listSeparator() == null || p.listSeparator().isEmpty() || p.listLastSeparator() == null || p.listLastSeparator().isEmpty()) {
            throw new IllegalStateException(where + "/phrases.json 缺少 listSeparator 或 listLastSeparator");
        }
    }

    /** 译文只换文字：编号、英文名、星座符号和日期表必须和简体中文一致 */
    private static void validateSameStructure(String where, Divination base, Divination d) {
        sameKeys(where, "tarot", base.tarot(), d.tarot(), c -> c.number() + "|" + c.code() + "|" + c.roman() + "|" + c.nameEn());
        if (base.answers().size() != d.answers().size()) {
            throw new IllegalStateException(where + "/answers.json 应为 " + base.answers().size() + " 句，实际 " + d.answers().size());
        }
        sameKeys(where, "lenormand", base.lenormand(), d.lenormand(), c -> c.number() + "|" + c.nameEn());
        sameKeys(where, "zodiac", base.zodiac(), d.zodiac(),
                z -> z.code() + "|" + z.nameEn() + "|" + z.glyph() + "|" + z.from() + "|" + z.to());
        sameKeys(where, "numerology", base.numerology(), d.numerology(), n -> String.valueOf(n.number()));
        sameKeys(where, "lots", base.lots(), d.lots(), lot -> String.valueOf(lot.number()));
    }

    private static <T> void sameKeys(String where, String file, List<T> base, List<T> other, Function<T, String> key) {
        List<String> a = base.stream().map(key).toList();
        List<String> b = other.stream().map(key).toList();
        if (a.equals(b)) return;
        for (int i = 0; i < Math.min(a.size(), b.size()); i++) {
            if (!Objects.equals(a.get(i), b.get(i))) {
                throw new IllegalStateException(where + "/" + file + ".json 第 " + (i + 1) + " 项和简体中文不一致：" + b.get(i) + " ≠ " + a.get(i));
            }
        }
        throw new IllegalStateException(where + "/" + file + ".json 条数和简体中文不一致");
    }

    private static void requirePlaceholders(String where, String text, String... placeholders) {
        requireText(where, text);
        for (String ph : placeholders) {
            if (!text.contains(ph)) throw new IllegalStateException(where + " 缺少 " + ph);
        }
    }

    private static void requireProfile(String where, Profile p) {
        if (p == null) throw new IllegalStateException(where + " 缺少档案");
        requireText(where, p.traits(), p.communication(), p.stress(), p.tip());
    }

    private static void requireText(String where, String... texts) {
        for (String t : texts) {
            if (t == null || t.isBlank()) throw new IllegalStateException(where + " 有空白文案");
        }
    }
}
