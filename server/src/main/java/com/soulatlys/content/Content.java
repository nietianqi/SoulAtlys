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

    public record TarotCardDef(
            String code, int number, String roman, String name, String nameEn, String keyword, String meaning, String question) {}

    public record AnswerDef(String answer, String followUp) {}

    /** 雷诺曼 36 张。topic 接在“说的是”后面，hint 接在“提醒你：”后面 */
    public record LenormandCardDef(int number, String name, String nameEn, String topic, String hint, String question) {}

    /** 星座和生命灵数共用的四段档案 */
    public record Profile(String traits, String communication, String stress, String tip) {}

    /** from、to 为 MM-dd，按固定日期表对应，不做精确换算（PRD F04） */
    public record ZodiacSignDef(String code, String name, String nameEn, String glyph, String from, String to, Profile profile) {

        public boolean covers(MonthDay day) {
            MonthDay start = MonthDay.parse("--" + from);
            MonthDay end = MonthDay.parse("--" + to);
            boolean afterStart = !day.isBefore(start);
            boolean beforeEnd = !day.isAfter(end);
            // 摩羯座跨年（12-22 至 01-19）
            return start.isAfter(end) ? afterStart || beforeEnd : afterStart && beforeEnd;
        }
    }

    public record NumerologyDef(int number, String title, Profile profile) {}

    /**
     * 星座配对（第二批·缘分类）。按两个星座的元素（火、土、风、水）组合给文案，共 10 组，不逐对编写。
     * elements 是四个元素的名称；pairs 的键为 FIRE-EARTH 这样的组合，按 FIRE、EARTH、AIR、WATER 的顺序排列。
     */
    public record MatchContent(Map<String, String> elements, Map<String, PairText> pairs) {}

    /** 不打分、不推测对方的想法：只写相处节奏、容易卡住的地方和一个可以试试的做法 */
    public record PairText(String title, String rhythm, String friction, String tip) {}

    /**
     * 原创签文（第二批·抽签类）。24 支，各借一个节气的景物，不分吉凶，不用神佛名号，不承诺效果。
     * verse 两行，用换行分隔。
     */
    public record LotDef(int number, String term, String verse, String wish, String people, String work, String step) {}

    /**
     * 拼接用的句式。tarotThemes 按主题，{kw} 换成牌的关键词；
     * lenormandReading 里的 {topicName}{topic}{hintName}{hint} 换成两张牌的名字和牌义。
     * 测评并列时，每个做法按 quizLabel 加引号（{label}），之间用 listSeparator，最后两个之间用 listLastSeparator。
     */
    public record Phrases(
            Map<String, String> tarotThemes,
            String lenormandReading,
            String quizPreparing,
            String quizLabel,
            String listSeparator,
            String listLastSeparator) {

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
            Reviewer reviewer,
            List<Behavior> behaviors,
            List<Question> questions,
            Map<String, ResultText> results,
            ResultText tie) {

        public Behavior behavior(String key) {
            return behaviors.stream().filter(b -> b.key().equals(key)).findFirst().orElseThrow();
        }
    }

    public record Reviewer(String name, String qualification, String reviewedOn) {}

    public record Behavior(String key, String label) {}

    public record Question(String id, String prompt, List<Option> options) {}

    public record Option(String label, String behavior) {}

    public record ResultText(String observation, String condition, String tip) {}
}
