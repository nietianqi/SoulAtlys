package com.soulatlys.content;

import com.soulatlys.content.Content.AnswerDef;
import com.soulatlys.content.Content.Detail;
import com.soulatlys.content.Content.LenormandCardDef;
import com.soulatlys.content.Content.LotDef;
import com.soulatlys.content.Content.MatchContent;
import com.soulatlys.content.Content.NumerologyDef;
import com.soulatlys.content.Content.OutlookDef;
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
            Content.SpreadContent spreads,
            List<AnswerDef> answers,
            List<LenormandCardDef> lenormand,
            List<ZodiacSignDef> zodiac,
            List<NumerologyDef> numerology,
            MatchContent match,
            List<LotDef> lots,
            List<OutlookDef> outlook,
            Phrases phrases,
            List<QuizDef> quizzes,
            /** 测评编号 → 做法或维度 → 深度报告正文 */
            Map<String, Map<String, Content.Deep>> reports,
            Content.PairContent pair,
            Map<String, Content.TraitDef> traits) {}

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

    /** 三种模式，按这个顺序组成配对的键（CARDINAL-FIXED） */
    public static final List<String> MODES = List.of("CARDINAL", "FIXED", "MUTABLE");

    /** 十二星座各自的模式（西洋占星的公版对应） */
    public static final Map<String, String> SIGN_MODES = Map.ofEntries(
            Map.entry("ARIES", "CARDINAL"), Map.entry("CANCER", "CARDINAL"), Map.entry("LIBRA", "CARDINAL"), Map.entry("CAPRICORN", "CARDINAL"),
            Map.entry("TAURUS", "FIXED"), Map.entry("LEO", "FIXED"), Map.entry("SCORPIO", "FIXED"), Map.entry("AQUARIUS", "FIXED"),
            Map.entry("GEMINI", "MUTABLE"), Map.entry("VIRGO", "MUTABLE"), Map.entry("SAGITTARIUS", "MUTABLE"), Map.entry("PISCES", "MUTABLE"));

    /** 周月主题至少要够十二星座每周各取一段，不重复。提问、答案、签文和测评都不限条数，想加就加 */
    private static final int OUTLOOK_MIN = 12;

    /** 答案之书同一天不重复，至少要够翻完当天的次数 */
    private static final int ANSWER_MIN = 3;

    private final Map<Lang, Divination> divination = new EnumMap<>(Lang.class);

    public ContentService() {
        JsonMapper mapper = JsonMapper.builder().build();
        for (Lang lang : Lang.values()) {
            String dir = "content/" + lang.tag() + "/";
            divination.put(lang, new Divination(
                    read(mapper, dir + "tarot.json", new TypeReference<>() {}),
                    read(mapper, dir + "spreads.json", new TypeReference<>() {}),
                    read(mapper, dir + "answers.json", new TypeReference<>() {}),
                    read(mapper, dir + "lenormand.json", new TypeReference<>() {}),
                    read(mapper, dir + "zodiac.json", new TypeReference<>() {}),
                    read(mapper, dir + "numerology.json", new TypeReference<>() {}),
                    read(mapper, dir + "match.json", new TypeReference<>() {}),
                    read(mapper, dir + "lots.json", new TypeReference<>() {}),
                    read(mapper, dir + "outlook.json", new TypeReference<>() {}),
                    read(mapper, dir + "phrases.json", new TypeReference<>() {}),
                    read(mapper, dir + "quizzes.json", new TypeReference<List<QuizDef>>() {}).stream().map(QuizDef::expanded).toList(),
                    read(mapper, dir + "report.json", new TypeReference<>() {}),
                    read(mapper, dir + "pair.json", new TypeReference<>() {}),
                    read(mapper, dir + "portrait.json", new TypeReference<>() {})));
        }
        Divination base = divination.get(Lang.DEFAULT);
        divination.forEach((lang, d) -> {
            validateDivination(lang.tag(), d);
            validateSpreads(lang.tag(), d.spreads());
            validateQuizzes(lang.tag(), d.quizzes());
            validateReports(lang.tag(), d.quizzes(), d.reports());
            validatePair(lang.tag(), d.pair());
            validateTraits(lang.tag(), d.quizzes(), d.traits());
            if (lang != Lang.DEFAULT) {
                validateSameStructure(lang.tag(), base, d);
                validateSameQuizzes(lang.tag(), base.quizzes(), d.quizzes());
            }
        });
    }

    /** 大牌的张数。大牌排在最前面，编号 0–21 */
    public static final int MAJORS = 22;

    /** 全部 78 张牌，图鉴和抽牌都用它。顺序就是编号，已经存下的抽牌记录靠它对应，不能改 */
    public List<TarotCardDef> tarot(Lang lang) {
        return divination.get(lang).tarot();
    }

    /** 大牌和四个牌组，按这个顺序组成两张牌的键（MAJOR-CUPS、CUPS-SWORDS） */
    public static final List<String> CARD_GROUPS = List.of("MAJOR", "WANDS", "CUPS", "SWORDS", "PENTACLES");

    /** 画像里特点的五组，按显示的顺序 */
    public static final List<String> TRAIT_GROUPS = List.of("STRENGTH", "RELATION", "TALK", "STRESS", "WORK");

    public Map<String, Content.TraitDef> traits(Lang lang) {
        return divination.get(lang).traits();
    }

    /** 双人测评最后三题的四个选项，顺序不能改 */
    public static final List<String> CARE_KINDS = List.of("WORDS", "TIME", "HELP", "CLOSE");

    private static final List<String> PAIR_PARTS = List.of("TALK", "TOGETHER", "SPACE", "REPAIR", "PLANS");

    public Content.PairContent pair(Lang lang) {
        return divination.get(lang).pair();
    }

    public Content.SpreadDef spread(String code, Lang lang) {
        return divination.get(lang).spreads().spreads().get(code);
    }

    public Content.SpreadCombo spreadCombo(Lang lang) {
        return divination.get(lang).spreads().combo();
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
        return pairKey(ELEMENTS, a, b);
    }

    /** 两个模式组成的键，同样与顺序无关 */
    public static String modeKey(String a, String b) {
        return pairKey(MODES, a, b);
    }

    /** 两张牌各属于哪一组，与顺序无关 */
    public static String cardPair(String a, String b) {
        return pairKey(CARD_GROUPS, a, b);
    }

    private static String pairKey(List<String> order, String a, String b) {
        return order.indexOf(a) <= order.indexOf(b) ? a + "-" + b : b + "-" + a;
    }

    public List<OutlookDef> outlook(Lang lang) {
        return divination.get(lang).outlook();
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

    public Content.Deep deep(String slug, String key, Lang lang) {
        return divination.get(lang).reports().get(slug).get(key);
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

    static void validateQuizzes(String where, List<QuizDef> quizzes) {
        for (QuizDef q : quizzes) {
            String at = where + " quiz " + q.slug();
            if (q.questions() == null || q.questions().isEmpty()) throw new IllegalStateException(at + " 至少要有 1 题");
            if (q.scaled()) validateScale(at, q);
            if (!AREAS.contains(q.area())) throw new IllegalStateException(at + " 的 area 应为七个方向之一：" + AREAS);
            requireText(at, q.title(), q.direction(), q.topic(), q.glyph(), q.intro(), q.adds());
            for (var b : q.behaviors()) requireText(at + " " + b.key(), b.label());
            for (var question : q.questions()) {
                requireText(at + " " + question.id(), question.prompt());
                for (var option : question.options()) {
                    requireText(at + " " + question.id(), option.label());
                    q.behavior(option.behavior());
                }
            }
            for (var b : q.behaviors()) {
                for (String key : q.scaled() ? LEVELS.stream().map(l -> b.key() + "." + l).toList() : List.of(b.key())) {
                    var text = q.results().get(key);
                    if (text == null) throw new IllegalStateException(at + " 缺少结果文案：" + key);
                    requireText(at + " " + key, text.observation(), text.condition(), text.tip());
                    if (q.scaled()) requireText(at + " " + key, text.label());
                }
            }
            if (q.tie() == null) throw new IllegalStateException(at + " 缺少并列结果文案");
            requirePlaceholders(at + " tie", q.tie().observation(), "{labels}");
            requireText(at + " tie", q.tie().condition(), q.tie().tip());
        }
    }

    /** 每套测评的每一项都要有深度报告正文，收了钱不能缺页 */
    static void validateReports(String where, List<QuizDef> quizzes, Map<String, Map<String, Content.Deep>> reports) {
        for (QuizDef q : quizzes) {
            var texts = reports.get(q.slug());
            if (texts == null) throw new IllegalStateException(where + " 缺少深度报告：" + q.slug());
            for (var b : q.behaviors()) {
                String at = where + " report " + q.slug() + " " + b.key();
                var d = texts.get(b.key());
                if (d == null) throw new IllegalStateException("缺少 " + at);
                requireText(at, d.step(), q.scaled() ? d.high() : d.gain(), q.scaled() ? d.low() : d.cost());
            }
        }
    }

    private static final List<String> LEVELS = List.of("LOW", "MID", "HIGH");

    /** 维度测评：五个选项，每个维度至少 1 题，题数不限，也可以不一样多（按平均分计）；除了只看高分的测评，正反向题都要有 */
    private static void validateScale(String at, QuizDef q) {
        if (q.scale().size() != 5) throw new IllegalStateException(at + " 的 scale 应为 5 个选项");
        requireText(at + " scale", q.scale().toArray(String[]::new));
        requireText(at, q.source());
        if (q.focus() != null && !q.highest()) throw new IllegalStateException(at + " 的 focus 只能是 HIGH 或不写");
        if (q.balanced() == null) throw new IllegalStateException(at + " 缺少 balanced 文案");
        requireText(at + " balanced", q.balanced().observation(), q.balanced().condition(), q.balanced().tip());
        for (var b : q.behaviors()) {
            requireText(at + " " + b.key(), b.about());
            var own = q.questions().stream().filter(x -> b.key().equals(x.behavior())).toList();
            if (own.isEmpty()) throw new IllegalStateException(at + " 这个维度没有题目：" + b.key());
            long reversed = own.stream().filter(x -> Boolean.TRUE.equals(x.reverse())).count();
            if (!q.highest() && (reversed == 0 || reversed == own.size())) throw new IllegalStateException(at + " 需要正反向题都有：" + b.key());
        }
    }

    /** 测评译文只换文字：题号、选项顺序和每个选项对应的做法必须一致，否则同一次作答在不同语言里会算出不同结果 */
    private static void validateSameQuizzes(String where, List<QuizDef> base, List<QuizDef> other) {
        sameKeys(where, "quizzes", base, other, q -> q.slug() + "|" + q.area() + "|" + q.version() + "|" + q.minutes() + "|" + q.open() + "|" + q.focus()
                + "|" + q.behaviors().stream().map(b -> b.key()).toList()
                + "|" + q.questions().stream()
                        .map(x -> x.id() + x.options().stream().map(o -> o.behavior() + o.value()).toList())
                        .toList());
    }

    private static void validateDivination(String where, Divination d) {
        var tarot = d.tarot();
        if (tarot.size() != 78 || tarot.stream().map(TarotCardDef::code).distinct().count() != 78) throw new IllegalStateException(where + "/tarot.json 应为 78 张不重复的牌，实际 " + tarot.size());
        for (int i = 0; i < tarot.size(); i++) {
            var c = tarot.get(i);
            if (c.number() != i) throw new IllegalStateException(where + "/tarot.json 第 " + i + " 张的 number 不对");
            String at = where + " tarot " + c.code();
            requireText(at, c.name(), c.nameEn(), c.keyword(), c.meaning(), c.question(), c.scene(), c.act());
            requireKeywords(at, c.keywords());
            requireText(at, c.watch());
            if (c.themes() == null || !c.themes().keySet().equals(THEMES)) throw new IllegalStateException(at + " 的 themes 应正好有 " + THEMES);
            c.themes().forEach((theme, text) -> requireText(at + " " + theme, text));
        }

        if (d.answers().size() < ANSWER_MIN || d.answers().stream().map(AnswerDef::answer).distinct().count() != d.answers().size()) {
            throw new IllegalStateException(where + "/answers.json 至少 " + ANSWER_MIN + " 句，且不能重复，实际 " + d.answers().size());
        }
        for (int i = 0; i < d.answers().size(); i++) {
            var a = d.answers().get(i);
            requireText(where + " answer " + i, a.answer(), a.followUp());
        }

        var lenormand = d.lenormand();
        if (lenormand.size() != 36) throw new IllegalStateException(where + "/lenormand.json 应为 36 张，实际 " + lenormand.size());
        for (int i = 0; i < lenormand.size(); i++) {
            var c = lenormand.get(i);
            if (c.number() != i + 1) throw new IllegalStateException(where + "/lenormand.json 第 " + (i + 1) + " 张的 number 不对");
            requireText(where + " lenormand " + c.number(), c.name(), c.nameEn(), c.topic(), c.hint(), c.question(), c.symbol(), c.love(), c.work());
            requireKeywords(where + " lenormand " + c.number(), c.keywords());
        }

        var zodiac = d.zodiac();
        if (zodiac.size() != 12) throw new IllegalStateException(where + "/zodiac.json 应为 12 个星座，实际 " + zodiac.size());
        zodiac.forEach(z -> {
            requireText(where + " zodiac " + z.code(), z.name(), z.nameEn(), z.ruler());
            requireProfile(where + " zodiac " + z.code(), z.profile());
            requireDetail(where + " zodiac " + z.code(), z.detail());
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
            requireDetail(where + " numerology " + n.number(), n.detail());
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
            requireText(where + " match.pairs." + key, t.title(), t.rhythm(), t.friction(), t.tip(), t.spark(), t.together(), t.opener());
        });
        if (match.modes() == null || !match.modes().keySet().equals(Set.copyOf(MODES))) {
            throw new IllegalStateException(where + "/match.json 的 modes 应正好有 " + MODES);
        }
        match.modes().forEach((mode, name) -> requireText(where + " match.modes." + mode, name));
        Set<String> modeKeys = new java.util.HashSet<>();
        for (String a : MODES) for (String b : MODES) modeKeys.add(modeKey(a, b));
        if (match.modePairs() == null || !match.modePairs().keySet().equals(modeKeys)) {
            throw new IllegalStateException(where + "/match.json 的 modePairs 应正好有这 6 组：" + modeKeys);
        }
        match.modePairs().forEach((key, t) -> {
            if (t == null) throw new IllegalStateException(where + " match.modePairs." + key + " 为空");
            requireText(where + " match.modePairs." + key, t.title(), t.body());
        });
        zodiac.forEach(z -> {
            if (!SIGN_ELEMENTS.containsKey(z.code()) || !SIGN_MODES.containsKey(z.code())) {
                throw new IllegalStateException(where + "/zodiac.json 的 " + z.code() + " 没有对应的元素或模式");
            }
        });

        var lots = d.lots();
        if (lots == null || lots.isEmpty()) {
            throw new IllegalStateException(where + "/lots.json 至少要有 1 支签");
        }
        for (int i = 0; i < lots.size(); i++) {
            var lot = lots.get(i);
            if (lot.number() != i + 1) throw new IllegalStateException(where + "/lots.json 第 " + (i + 1) + " 支的 number 不对");
            requireText(where + " lot " + lot.number(), lot.term(), lot.verse(), lot.reading(), lot.wish(), lot.people(), lot.work(),
                    lot.love(), lot.outing(), lot.lost(), lot.step());
            if (!lot.verse().contains("\n")) throw new IllegalStateException(where + " lot " + lot.number() + " 的签诗应为两行");
        }

        var outlook = d.outlook();
        if (outlook == null || outlook.size() < OUTLOOK_MIN) {
            throw new IllegalStateException(where + "/outlook.json 至少 " + OUTLOOK_MIN + " 段，实际 " + (outlook == null ? 0 : outlook.size()));
        }
        for (int i = 0; i < outlook.size(); i++) {
            var o = outlook.get(i);
            requireText(where + " outlook " + (i + 1), o.theme(), o.overview(), o.people(), o.work(), o.step());
        }

        Phrases p = d.phrases();
        if (p == null || p.tarotThemes() == null || !p.tarotThemes().keySet().equals(THEMES)) {
            throw new IllegalStateException(where + "/phrases.json 的 tarotThemes 应正好有 " + THEMES);
        }
        p.tarotThemes().forEach((theme, questions) -> {
            if (questions.isEmpty()) throw new IllegalStateException(where + " tarotThemes." + theme + " 至少要有 1 句");
            questions.forEach(text -> requirePlaceholders(where + " tarotThemes." + theme, text, "{kw}"));
        });
        requirePlaceholders(where + " lenormandReading", p.lenormandReading(), "{topicName}", "{topic}", "{hintName}", "{hint}");
        requireText(where + " quizPreparing", p.quizPreparing());
        requirePlaceholders(where + " quizLabel", p.quizLabel(), "{label}");
        if (p.listSeparator() == null || p.listSeparator().isEmpty() || p.listLastSeparator() == null || p.listLastSeparator().isEmpty()) {
            throw new IllegalStateException(where + "/phrases.json 缺少 listSeparator 或 listLastSeparator");
        }
    }

    /** 每套测评能得出的每种结果都要有一个特点；只看高分的测评不写偏低的 */
    private static void validateTraits(String where, List<QuizDef> quizzes, Map<String, Content.TraitDef> traits) {
        Set<String> keys = new java.util.HashSet<>();
        for (QuizDef q : quizzes) for (var b : q.behaviors()) {
            if (!q.scaled()) keys.add(q.slug() + "." + b.key());
            else {
                keys.add(q.slug() + "." + b.key() + ".HIGH");
                if (!q.highest()) keys.add(q.slug() + "." + b.key() + ".LOW");
            }
        }
        if (!traits.keySet().equals(keys)) {
            Set<String> diff = new java.util.TreeSet<>(keys);
            for (String k : traits.keySet()) if (!diff.remove(k)) diff.add(k);
            throw new IllegalStateException(where + "/portrait.json 缺少或多出 " + diff);
        }
        traits.forEach((k, t) -> {
            requireText(where + "/portrait.json " + k, t.text());
            if (!TRAIT_GROUPS.contains(t.group())) throw new IllegalStateException(where + "/portrait.json " + k + " 的 group 无效");
        });
    }

    /** 五项各三题三个选项，加上三题“感受到在意的方式”；两个人怎么组合都要有一段话 */
    private static void validatePair(String where, Content.PairContent c) {
        String at = where + "/pair.json";
        if (!c.parts().stream().map(Content.PairPart::key).toList().equals(PAIR_PARTS)) throw new IllegalStateException(at + " 应依次有 " + PAIR_PARTS);
        for (var p : c.parts()) {
            requireText(at + " " + p.key(), p.name(), p.high(), p.mid(), p.low());
            requirePairQuestions(at + " " + p.key(), p.questions(), 3);
            if (!p.texts().keySet().equals(Set.of("HIGH", "LOW", "DIFF", "MIX"))) throw new IllegalStateException(at + " " + p.key() + " 的 texts 不完整");
            p.texts().forEach((k, t) -> requireText(at + " " + p.key() + "." + k, t.text(), t.action()));
        }
        var care = c.care();
        requireText(at + " care", care.name());
        requirePairQuestions(at + " care", care.questions(), CARE_KINDS.size());
        if (!care.kinds().keySet().equals(Set.copyOf(CARE_KINDS))) throw new IllegalStateException(at + " 的 kinds 应为 " + CARE_KINDS);
        care.kinds().forEach((k, v) -> requireText(at + " " + k, v.label(), v.action()));
        if (!care.texts().keySet().equals(Set.of("SAME", "DIFF"))) throw new IllegalStateException(at + " care 的 texts 不完整");
        care.texts().forEach((k, t) -> requireText(at + " care." + k, t.text()));
    }

    private static void requirePairQuestions(String at, List<Content.PairQuestion> questions, int options) {
        if (questions.size() != 3) throw new IllegalStateException(at + " 应有 3 题");
        for (var q : questions) {
            requireText(at, q.prompt());
            if (q.options().size() != options) throw new IllegalStateException(at + " 每题应有 " + options + " 个选项");
            requireText(at, q.options().toArray(String[]::new));
        }
    }

    /** 每个牌阵的位置数要和 Spread 一致，组合的句子一句都不能缺 */
    private static void validateSpreads(String where, Content.SpreadContent c) {
        String at = where + "/spreads.json";
        var codes = java.util.Arrays.stream(com.soulatlys.tarot.Spread.values()).map(Enum::name).collect(Collectors.toSet());
        if (c.spreads() == null || !c.spreads().keySet().equals(codes)) throw new IllegalStateException(at + " 应正好有 " + codes);
        for (var s : com.soulatlys.tarot.Spread.values()) {
            var d = c.spreads().get(s.name());
            requireText(at + " " + s, d.title(), d.lead(), d.close());
            if (d.positions() == null || d.positions().size() != s.texts()) throw new IllegalStateException(at + " " + s + " 应有 " + s.texts() + " 个位置");
            for (var p : d.positions()) {
                requireText(at + " " + s, p.ask());
                if (s.texts() > 1) requireText(at + " " + s, p.name());
            }
        }
        var combo = c.combo();
        requireText(at, combo.minors());
        requirePlaceholders(at + " majors", combo.majors(), "{n}", "{m}");
        requirePlaceholders(at + " courts", combo.courts(), "{m}");
        requirePlaceholders(at + " reversed", combo.reversed(), "{m}");
        requirePlaceholders(at + " number", combo.number(), "{m}", "{word}");
        requirePlaceholders(at + " pair", combo.pair(), "{a}", "{ca}", "{b}", "{cb}", "{text}");
        if (combo.numbers().size() != 10) throw new IllegalStateException(at + " 的 numbers 应为 10 个");
        requireText(at + " numbers", combo.numbers().toArray(String[]::new));
        if (!combo.suits().keySet().equals(Set.copyOf(CARD_GROUPS.subList(1, 5)))) throw new IllegalStateException(at + " 的 suits 应为四个牌组");
        combo.suits().forEach((k, text) -> requirePlaceholders(at + " suits." + k, text, "{m}"));
        Set<String> keys = new java.util.HashSet<>();
        for (String a : CARD_GROUPS) for (String b : CARD_GROUPS) keys.add(pairKey(CARD_GROUPS, a, b));
        if (!combo.pairs().keySet().equals(keys)) throw new IllegalStateException(at + " 的 pairs 应正好有这 15 组：" + keys);
        combo.pairs().forEach((k, text) -> requireText(at + " pairs." + k, text));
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
        // 提问和周月主题按序号取，条数不同就会各说各的
        sameKeys(where, "outlook", base.outlook(), d.outlook(), o -> "");
        base.phrases().tarotThemes().forEach((theme, questions) ->
                sameKeys(where, "phrases.tarotThemes." + theme, questions, d.phrases().tarotThemes().get(theme), text -> ""));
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

    private static void requireKeywords(String where, List<String> keywords) {
        if (keywords == null || keywords.size() != 3) throw new IllegalStateException(where + " 的 keywords 应为 3 个");
        requireText(where, keywords.toArray(String[]::new));
    }

    private static void requireDetail(String where, Detail d) {
        if (d == null) throw new IllegalStateException(where + " 缺少 detail");
        requireKeywords(where, d.keywords());
        requireText(where, d.love(), d.friends(), d.work(), d.recharge());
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
