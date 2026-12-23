package com.soulatlys.content;

import java.time.MonthDay;
import java.util.List;
import java.util.Map;

/**
 * src/main/resources/content/ 下 JSON 的结构。
 * 占卜和测评内容每种语言一个文件夹（content/{zh-Hans,ja,en,ko}/）。
 * 编号、英文名、测评题号和每个选项对应的做法，各语言必须一致。
 */
public final class Content {

    private Content() {}

    /**
     * 塔罗牌。scene 说明传统牌面上画了什么、各代表什么；act 是今天可以做的一小步。
     * watch 是用过头时要留意的地方，逆位时也用它；themes 是四个主题各一句解读。
     */
    public record TarotCardDef(
            String code, int number, String roman, String name, String nameEn, String keyword, List<String> keywords,
            String meaning, String question, String scene, String watch, String act, Map<String, String> themes) {}

    /** 牌阵。每周和年度的位置名按日期写，positions 只有一句提问 */
    public record SpreadDef(String title, String lead, List<SpreadPlace> positions, String close) {}

    public record SpreadPlace(String name, String ask) {}

    /**
     * 把一副牌连起来看的句子。majors、minors 看大牌多不多；suits 是哪个牌组最多；courts 是宫廷牌；reversed 是逆位；
     * number 和 numbers（王牌到十各一个词）是同样的数字；pair 是两两组合的句式，pairs 按两张牌各属于哪一组取一句。
     */
    public record SpreadCombo(String majors, String minors, Map<String, String> suits, String courts, String reversed, String number,
                              List<String> numbers, String pair, Map<String, String> pairs) {}

    public record SpreadContent(Map<String, SpreadDef> spreads, SpreadCombo combo) {}

    /** 「我的画像」里的一个特点。编号是“测评.做法”，维度测评再加档位，如 big-five.E.HIGH */
    public record TraitDef(String group, String text) {}

    /** 双人测评的一题。每项三题，选项从“偏多”排到“偏少”；最后三题的四个选项对应 ContentService.CARE_KINDS */
    public record PairQuestion(String prompt, List<String> options) {}

    public record DuoText(String text, String action) {}

    /** high、mid、low 是三档各自的说法；texts 按两个人的档位取：HIGH、LOW 两人一样，DIFF 一高一低，MIX 其他 */
    public record PairPart(String key, String name, String high, String mid, String low, List<PairQuestion> questions, Map<String, DuoText> texts) {}

    public record PairKind(String label, String action) {}

    /** 感受到在意的方式。texts 只有 SAME 和 DIFF，要做的小事写在 kinds 里 */
    public record PairCare(String name, Map<String, PairKind> kinds, List<PairQuestion> questions, Map<String, DuoText> texts) {}

    public record PairContent(List<PairPart> parts, PairCare care) {}

    public record AnswerDef(String answer, String followUp) {}

    /**
     * 雷诺曼 36 张。topic 接在“说的是”后面，hint 接在“提醒你：”后面。
     * symbol 说明这个图案为什么有这层意思；love、work 是放到关系和工作学习里怎么看。
     */
    public record LenormandCardDef(
            int number, String name, String nameEn, String topic, String hint, String question,
            List<String> keywords, String symbol, String love, String work) {}

    /** 星座和生命灵数共用的四段档案 */
    public record Profile(String traits, String communication, String stress, String tip) {}

    /** 档案的展开部分，星座和生命灵数共用：三个关键词，感情、朋友、工作学习里的样子，以及怎样恢复精神 */
    public record Detail(List<String> keywords, String love, String friends, String work, String recharge) {}

    /** from、to 为 MM-dd，按固定日期表对应，不做精确换算（PRD F04）。ruler 是现代西洋占星的守护星 */
    public record ZodiacSignDef(
            String code, String name, String nameEn, String glyph, String from, String to, String ruler, Profile profile, Detail detail) {

        public boolean covers(MonthDay day) {
            MonthDay start = MonthDay.parse("--" + from);
            MonthDay end = MonthDay.parse("--" + to);
            boolean afterStart = !day.isBefore(start);
            boolean beforeEnd = !day.isAfter(end);
            // 摩羯座跨年（12-22 至 01-19）
            return start.isAfter(end) ? afterStart || beforeEnd : afterStart && beforeEnd;
        }
    }

    public record NumerologyDef(int number, String title, Profile profile, Detail detail) {}

    /**
     * 星座配对（第二批·缘分类）。按两个星座的元素（火、土、风、水）组合给文案，共 10 组，不逐对编写。
     * elements 是四个元素的名称；pairs 的键为 FIRE-EARTH 这样的组合，按 FIRE、EARTH、AIR、WATER 的顺序排列。
     * 同样是火与水，白羊和巨蟹、狮子和天蝎的节奏也有差别，所以再按星座模式（开创、固定、变动）给一段，共 6 组。
     */
    public record MatchContent(
            Map<String, String> elements, Map<String, String> modes, Map<String, PairText> pairs, Map<String, ModeText> modePairs) {}

    /**
     * 不打分、不推测对方的想法：只写相处节奏、互相带来的东西、容易卡住的地方和可以试试的做法。
     * together 是适合一起做的事，opener 是一句可以直接说出口的开场白。
     */
    public record PairText(String title, String rhythm, String friction, String tip, String spark, String together, String opener) {}

    public record ModeText(String title, String body) {}

    /**
     * 原创签文（第二批·抽签类）。48 支：前 24 支各借一个节气的景物，后 24 支从七十二候里每个节气取一候，不分吉凶，不用神佛名号，不承诺效果。
     * verse 两行，用换行分隔；reading 用白话解释签诗。love、outing、lost 是感情、出行和找东西，写成提醒，不作预言。
     */
    public record LotDef(
            int number, String term, String verse, String reading, String wish, String people, String work,
            String love, String outing, String lost, String step) {}

    /** 星座周期主题，48 段，按周或月轮换。编辑写的主题，不是天体位置的预测 */
    public record OutlookDef(String theme, String overview, String people, String work, String step) {}

    /**
     * 拼接用的句式。tarotThemes 每个主题 20 句提问，按牌的编号取一句，{kw} 换成牌的关键词；
     * lenormandReading 里的 {topicName}{topic}{hintName}{hint} 换成两张牌的名字和牌义。
     * 测评并列时，每个做法按 quizLabel 加引号（{label}），之间用 listSeparator，最后两个之间用 listLastSeparator。
     */
    public record Phrases(
            Map<String, List<String>> tarotThemes,
            String lenormandReading,
            String quizPreparing,
            String quizLabel,
            String listSeparator,
            String listLastSeparator) {

        /** 同一张牌、同一个主题总是同一句，分享到社区后别人看到的提问才不会变 */
        public String tarotQuestion(String theme, TarotCardDef card) {
            List<String> questions = tarotThemes.get(theme);
            return questions.get(card.number() % questions.size()).replace("{kw}", card.keyword());
        }

        /** 把几个做法连成一句里的列举，如「先追问」、「先等待」和「商量联系时间」 */
        public String labels(List<String> labels) {
            List<String> quoted = labels.stream().map(l -> quizLabel.replace("{label}", l)).toList();
            if (quoted.size() <= 1) return String.join("", quoted);
            return String.join(listSeparator, quoted.subList(0, quoted.size() - 1)) + listLastSeparator + quoted.getLast();
        }
    }

    public record QuizDef(
            String slug,
            String title,
            String direction,
            /** 七个方向之一（BRD B13），与倾诉咨询的方向、社区板块共用；各语言必须一致 */
            String area,
            String topic,
            int minutes,
            String version,
            String glyph,
            boolean open,
            String intro,
            List<Behavior> behaviors,
            List<Question> questions,
            Map<String, ResultText> results,
            ResultText tie,
            /** 维度测评共用的五个同意度选项，从“非常不符合”到“非常符合”；情境测评为 null */
            List<String> scale,
            /** 维度测评各项都居中时的文案 */
            ResultText balanced,
            /** 维度测评的题目来源和局限，介绍页和结果页都要显示 */
            String source,
            /** HIGH：看哪几项最高（兴趣、常用方式、原因），解读按分数从高到低排。null：看离中点最远的维度，两端都有意义 */
            String focus,
            /** 做完这一套，「我的画像」里会多看到什么，一句话；推荐下一套时当作理由 */
            String adds) {

        /** 维度测评按同意度计分（每题 1–5 分）；情境测评按做法计次 */
        public boolean scaled() {
            return scale != null;
        }

        /** 把维度测评的共用选项展开到每一题，反向题倒着计分。展开后两种测评用同一套累加逻辑 */
        QuizDef expanded() {
            if (!scaled()) return this;
            List<Question> list = questions.stream().map(q -> {
                List<Option> options = new java.util.ArrayList<>();
                for (int i = 0; i < scale.size(); i++) {
                    int points = Boolean.TRUE.equals(q.reverse()) ? scale.size() - i : i + 1;
                    options.add(new Option(scale.get(i), q.behavior(), points));
                }
                return new Question(q.id(), q.prompt(), List.copyOf(options), q.behavior(), q.reverse());
            }).toList();
            return new QuizDef(slug, title, direction, area, topic, minutes, version, glyph, open, intro,
                    behaviors, list, results, tie, scale, balanced, source, focus, adds);
        }

        public Behavior behavior(String key) {
            return behaviors.stream().filter(b -> b.key().equals(key)).findFirst().orElseThrow();
        }

        /** 只看高分的测评：低分表示少用或不感兴趣，不算“突出” */
        public boolean highest() {
            return "HIGH".equals(focus);
        }

        /** 某个维度的题数 */
        public int items(String key) {
            return (int) questions.stream().filter(q -> key.equals(q.behavior())).count();
        }

        /** 平均分低于 2.5 为 LOW，高于 3.5 为 HIGH，其余为 MID。只描述本人作答的位置，不和别人比较 */
        public String level(String key, int sum) {
            int n = items(key);
            return sum * 2 < n * 5 ? "LOW" : sum * 2 > n * 7 ? "HIGH" : "MID";
        }
    }

    /** about 说明维度看的是什么，只有维度测评填写 */
    public record Behavior(String key, String label, String about) {}

    /**
     * 深度报告里每一项的正文（report.json）。情境测评写 gain（这样做照顾到什么）和 cost（什么时候会卡住），
     * 维度测评写 high、low（偏高、偏低时各自的长处和要留意的地方）；step 是可以试的说法或做法。
     */
    public record Deep(String gain, String cost, String high, String low, String step) {}

    /** 情境测评写 options；维度测评写 behavior（所属维度）和 reverse（反向计分），选项由 scale 展开 */
    public record Question(String id, String prompt, List<Option> options, String behavior, Boolean reverse) {}

    /** points 只有维度测评有，情境测评每选一次计 1 */
    public record Option(String label, String behavior, Integer points) {

        public int value() {
            return points == null ? 1 : points;
        }
    }

    /** 维度测评的结果键为 维度.LOW / .MID / .HIGH，label 是这一档的说法 */
    public record ResultText(String observation, String condition, String tip, String label) {}
}
