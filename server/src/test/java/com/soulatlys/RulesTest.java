package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.soulatlys.answerbook.AnswerBookService;
import com.soulatlys.auth.AuthService;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.divination.LenormandService;
import com.soulatlys.divination.LotService;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.safety.SafetyService;
import com.soulatlys.tarot.TarotService;
import com.soulatlys.tarot.TarotService.Theme;
import java.time.MonthDay;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/** 业务规则：牌面固定、次数上限、测评计分与并列、记录对比、危机词。 */
@SpringBootTest
class RulesTest {

    @Autowired TarotService tarot;
    @Autowired AnswerBookService answerBook;
    @Autowired QuizService quizzes;
    @Autowired com.soulatlys.quiz.QuizAttemptRepository quizAttempts;
    @Autowired com.soulatlys.common.Times times;
    @Autowired org.springframework.jdbc.core.simple.JdbcClient jdbc;

    @Test
    void unreviewedQuizzesAreUnavailableOutsidePreview() {
        var gated = new QuizService(content, quizAttempts, times, new com.soulatlys.quiz.QuizReviews(jdbc, times, content,
                new com.soulatlys.config.AppConfig.AppProperties(false, true, 30, 1, false, false)));
        for (var lang : Lang.values()) assertThat(gated.list(lang)).noneMatch(QuizService.Summary::open);
    }
    @Autowired AuthService auth;
    @Autowired SafetyService safety;
    @Autowired LenormandService lenormand;
    @Autowired LotService lots;
    @Autowired ContentService content;
    @Autowired tools.jackson.databind.json.JsonMapper json;

    private static final Lang ZH = Lang.ZH_HANS;

    private static Viewer guest() {
        return new Viewer(null, UUID.randomUUID().toString());
    }

    private Viewer user() {
        return login(null);
    }

    /** 登录；clientId 不为空时表示在这台设备上以游客身份用过 */
    private Viewer login(String clientId) {
        String email = "t" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        String code = auth.start(email);
        var session = auth.verify(email, code, true, "zh-Hans", clientId);
        return new Viewer(session.user().id(), null);
    }

    @Test
    void dailyCardIsFixedForTheDayAndThemeOnlyChangesTheQuestion() {
        Viewer v = guest();
        assertThatThrownBy(() -> tarot.today(v, null, ZH))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("NOT_DRAWN");

        var plain = tarot.draw(v, null, ZH);
        var love = tarot.draw(v, Theme.LOVE, ZH);
        var work = tarot.today(v, Theme.WORK, ZH);

        assertThat(love.card()).isEqualTo(plain.card());
        assertThat(work.card()).isEqualTo(plain.card());
        assertThat(love.question()).startsWith("在感情里").contains("「" + plain.card().keyword() + "」");
        assertThat(love.recommendation().slug()).isEqualTo("intimacy");
        assertThat(tarot.today(v, Theme.PEOPLE, ZH).recommendation().slug()).isEqualTo("boundaries");
        assertThat(work.recommendation().slug()).isEqualTo("work-rhythm");
        assertThat(work.recommendation().note()).isNull();
        // 没有对应测评的主题仍然如实说明还在准备
        assertThat(quizzes.recommend("OTHER", ZH).note()).contains("还在准备");
    }

    @Test
    void guestCardAndAnswerCountCarryOverAfterLogin() {
        Viewer guest = guest();
        var card = tarot.draw(guest, null, ZH).card();
        var first = answerBook.open(guest, ZH);
        answerBook.open(guest, ZH);

        Viewer user = login(guest.clientId());
        assertThat(tarot.today(user, Theme.SELF, ZH).card()).isEqualTo(card);
        var state = answerBook.today(user, ZH);
        assertThat(state.used()).isEqualTo(2);
        assertThat(state.remaining()).isEqualTo(1);
        var third = answerBook.open(user, ZH);
        assertThat(third.answer()).isNotEqualTo(first.answer());
        assertThatThrownBy(() -> answerBook.open(user, ZH))
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("DAILY_LIMIT");
    }

    @Test
    void lenormandPairIsFixedForTheDayAndNeverRepeatsACard() {
        Viewer v = guest();
        assertThatThrownBy(() -> lenormand.today(v, ZH))
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("NOT_DRAWN");
        var first = lenormand.draw(v, ZH);
        var again = lenormand.draw(v, ZH);
        assertThat(again.topicCard()).isEqualTo(first.topicCard());
        assertThat(again.hintCard()).isEqualTo(first.hintCard());
        assertThat(lenormand.today(v, ZH).reading()).isEqualTo(first.reading());
        assertThat(first.reading()).contains("「" + first.topicCard().name() + "」", "「" + first.hintCard().name() + "」");

        // 换很多人抽，两张都不重复，编号都在 1–36
        for (int i = 0; i < 300; i++) {
            var pair = lenormand.draw(guest(), ZH);
            assertThat(pair.topicCard().number()).isNotEqualTo(pair.hintCard().number());
            assertThat(pair.topicCard().number()).isBetween(1, 36);
            assertThat(pair.hintCard().number()).isBetween(1, 36);
        }
    }

    @Test
    void lotIsFixedForTheDayCarriesOverAfterLoginAndOnlyTranslates() {
        Viewer guest = guest();
        assertThatThrownBy(() -> lots.today(guest, ZH))
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("NOT_DRAWN");
        var first = lots.draw(guest, ZH);
        assertThat(lots.draw(guest, ZH).lot()).isEqualTo(first.lot());
        assertThat(lots.today(guest, ZH).lot()).isEqualTo(first.lot());
        assertThat(first.lot().number()).isBetween(1, content.lots(ZH).size());
        assertThat(first.lot().verse()).contains("\n");

        // 换语言只换译文，签号不变
        assertThat(lots.today(guest, Lang.JA).lot().number()).isEqualTo(first.lot().number());
        assertThat(lots.today(guest, Lang.EN).lot().term()).isNotEqualTo(first.lot().term());

        // 登录后还是同一支
        Viewer user = login(guest.clientId());
        assertThat(lots.today(user, ZH).lot()).isEqualTo(first.lot());

        // 很多人抽，签号都在 1–24，并且不会总是同一支
        var seen = new HashSet<Integer>();
        for (int i = 0; i < 200; i++) seen.add(lots.draw(guest(), ZH).lot().number());
        assertThat(seen).allMatch(n -> n >= 1 && n <= content.lots(ZH).size()).hasSizeGreaterThan(12);
    }

    /** 主题只换解读和提问，牌不变；分享到社区的提问和自己看到的是同一句 */
    @Test
    void themeReadingAndQuestionDependOnlyOnTheCardAndTheme() {
        Viewer v = guest();
        assertThat(tarot.draw(v, null, ZH).reading()).isNull();
        for (Lang lang : Lang.values()) {
            for (Theme theme : Theme.values()) {
                var day = tarot.today(v, theme, lang);
                var card = content.tarot(lang).get(day.card().number());
                assertThat(day.reading()).isEqualTo(card.themes().get(theme.name()));
                assertThat(tarot.sharedCard(day.card().code(), theme, lang).orElseThrow().question()).isEqualTo(day.question());
            }
        }
        // 大牌和小牌都抽得到，每张牌的四段解读和要留意的地方互不相同
        var drawn = new HashSet<Integer>();
        for (int i = 0; i < 400; i++) drawn.add(tarot.draw(guest(), null, ZH).card().number());
        assertThat(drawn).hasSizeGreaterThan(60).anyMatch(n -> n < 22).anyMatch(n -> n >= 22);
        for (Lang lang : Lang.values()) {
            var texts = content.tarot(lang).stream().flatMap(c -> java.util.stream.Stream.concat(java.util.stream.Stream.of(c.watch()), c.themes().values().stream())).toList();
            assertThat(texts).hasSize(78 * 5).doesNotHaveDuplicates();
        }
        // 78 张牌把每个主题的提问都用上
        for (Theme theme : Theme.values()) {
            assertThat(content.tarot(ZH).stream()
                    .map(c -> content.phrases(ZH).tarotQuestion(theme.name(), c).replace("「" + c.keyword() + "」", "")).distinct())
                    .hasSize(Math.min(content.tarot(ZH).size(), content.phrases(ZH).tarotThemes().get(theme.name()).size()));
        }
    }

    /** 占卜内容不写“凶”“灾”“注定”等断言（PRD“占卜的共同规则”）。除了牌名（如「運命の輪」）逐条检查 */
    @Test
    void newDivinationTextAvoidsFatalisticWords() {
        var banned = java.util.Map.of(
                ZH, List.of("凶", "灾", "注定", "命中"),
                Lang.JA, List.of("凶", "災", "運命", "宿命"),
                Lang.EN, List.of("doom", "curse", "misfortune", "destined", "fate"),
                Lang.KO, List.of("재앙", "숙명", "운명", "불운"));
        banned.forEach((lang, words) -> {
            var texts = new java.util.ArrayList<String>();
            for (Object part : List.of(content.tarot(lang), content.lenormand(lang), content.zodiac(lang),
                    List.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33).stream().map(n -> content.lifePath(n, lang).orElseThrow()).toList(),
                    java.util.Arrays.stream(com.soulatlys.tarot.Spread.values()).map(x -> content.spread(x.name(), lang)).toList(), content.spreadCombo(lang),
                    content.lots(lang), content.outlook(lang), content.match(lang), content.answers(lang), content.phrases(lang))) {
                collectTexts(json.valueToTree(part), texts);
            }
            assertThat(texts).hasSizeGreaterThan(1500);
            // 主关键词单独显示，另外三个不能和它重复
            assertThat(content.tarot(lang)).allSatisfy(c -> assertThat(c.keywords()).noneMatch(c.keyword()::equalsIgnoreCase));
            for (String text : texts) {
                for (String word : words) {
                    assertThat(text.toLowerCase()).as(lang + " 文案不应出现「" + word + "」：" + text).doesNotContain(word);
                }
            }
        });
    }

    private static void collectTexts(tools.jackson.databind.JsonNode node, List<String> texts) {
        if (node.isString()) texts.add(node.stringValue());
        node.properties().forEach(e -> {
            if (!e.getKey().equals("name")) collectTexts(e.getValue(), texts);
        });
        if (node.isArray()) node.forEach(child -> collectTexts(child, texts));
    }

    @Test
    void modePairsIgnoreTheOrder() {
        assertThat(ContentService.modeKey("MUTABLE", "CARDINAL")).isEqualTo("CARDINAL-MUTABLE");
        assertThat(ContentService.modeKey("FIXED", "MUTABLE")).isEqualTo("FIXED-MUTABLE");
        // 每种模式 4 个星座，每个元素里三种模式各一个
        assertThat(ContentService.SIGN_MODES.keySet().stream()
                .map(s -> ContentService.SIGN_ELEMENTS.get(s) + ContentService.SIGN_MODES.get(s)).distinct()).hasSize(12);
    }

    @Test
    void lenormandPairCarriesOverAfterLogin() {
        Viewer guest = guest();
        var pair = lenormand.draw(guest, ZH);
        Viewer user = login(guest.clientId());
        assertThat(lenormand.today(user, ZH).topicCard()).isEqualTo(pair.topicCard());
        assertThat(lenormand.today(user, ZH).hintCard()).isEqualTo(pair.hintCard());
    }

    @Test
    void zodiacUsesTheFixedDateTable() {
        assertThat(content.signFor(MonthDay.of(3, 21)).code()).isEqualTo("ARIES");
        assertThat(content.signFor(MonthDay.of(4, 19)).code()).isEqualTo("ARIES");
        assertThat(content.signFor(MonthDay.of(4, 20)).code()).isEqualTo("TAURUS");
        assertThat(content.signFor(MonthDay.of(12, 22)).code()).isEqualTo("CAPRICORN");
        assertThat(content.signFor(MonthDay.of(1, 19)).code()).isEqualTo("CAPRICORN");
        assertThat(content.signFor(MonthDay.of(1, 20)).code()).isEqualTo("AQUARIUS");
        assertThat(content.signFor(MonthDay.of(2, 29)).code()).isEqualTo("PISCES");
    }

    @Test
    void changingLanguageOnlyChangesTheWording() {
        Viewer v = guest();
        var zh = tarot.draw(v, Theme.LOVE, ZH);
        var ja = tarot.today(v, Theme.LOVE, Lang.JA);
        var en = tarot.today(v, Theme.LOVE, Lang.EN);
        var ko = tarot.today(v, Theme.LOVE, Lang.KO);
        assertThat(List.of(ja, en, ko)).allSatisfy(d -> {
            assertThat(d.card().code()).isEqualTo(zh.card().code());
            assertThat(d.card().nameEn()).isEqualTo(zh.card().nameEn());
        });
        // 日文有些牌名和中文同形（如「恋人」「世界」），所以只比较韩文
        assertThat(ko.card().name()).isNotEqualTo(zh.card().name());
        assertThat(ja.question()).startsWith("恋愛").contains("「" + ja.card().keyword() + "」");
        assertThat(en.question()).contains("“" + en.card().keyword() + "”");
        assertThat(ko.question()).contains("‘" + ko.card().keyword() + "’");
        assertThat(tarot.today(v, Theme.WORK, Lang.EN).recommendation().title()).isEqualTo("My Work Rhythm");
        assertThat(quizzes.recommend("OTHER", Lang.EN).note()).startsWith("Self-checks");

        var pair = lenormand.draw(v, ZH);
        var pairEn = lenormand.today(v, Lang.EN);
        assertThat(pairEn.topicCard().number()).isEqualTo(pair.topicCard().number());
        assertThat(pairEn.hintCard().number()).isEqualTo(pair.hintCard().number());
        assertThat(pairEn.reading())
                .startsWith("Your theme card, " + pairEn.topicCard().name() + ",")
                .doesNotContain("{");
        assertThat(lenormand.today(v, Lang.KO).reading()).startsWith("주제 카드").doesNotContain("{");

        var opened = answerBook.open(v, ZH);
        var lastJa = answerBook.today(v, Lang.JA).last();
        assertThat(lastJa.page()).isEqualTo(opened.page());
        assertThat(lastJa.answer()).isNotEqualTo(opened.answer());
    }

    @Test
    void everyLanguageHasTheSameProfiles() {
        for (Lang lang : Lang.values()) {
            assertThat(content.zodiac(lang)).extracting(z -> z.code())
                    .containsExactlyElementsOf(content.zodiac(ZH).stream().map(z -> z.code()).toList());
            for (int n : ContentService.LIFE_PATH_NUMBERS) {
                assertThat(content.lifePath(n, lang)).isPresent();
            }
        }
        assertThat(content.sign("LEO", Lang.JA).orElseThrow().name()).isEqualTo("獅子座");
        assertThat(content.sign("LEO", Lang.KO).orElseThrow().name()).isEqualTo("사자자리");
        assertThat(Lang.fromHeader("ja-JP,ja;q=0.9,en;q=0.8")).isEqualTo(Lang.JA);
        assertThat(Lang.fromHeader("fr-FR,ko;q=0.5")).isEqualTo(Lang.KO);
        assertThat(Lang.fromHeader("fr")).isEqualTo(Lang.ZH_HANS);
        assertThat(Lang.fromHeader("not a header;;")).isEqualTo(Lang.ZH_HANS);
    }

    @Test
    void answerBookAllowsThreeDistinctAnswersPerDay() {
        Viewer v = guest();
        var seen = new HashSet<String>();
        for (int i = 1; i <= 3; i++) {
            var opened = answerBook.open(v, ZH);
            assertThat(opened.used()).isEqualTo(i);
            assertThat(opened.remaining()).isEqualTo(3 - i);
            seen.add(opened.answer());
        }
        assertThat(seen).hasSize(3);
        assertThatThrownBy(() -> answerBook.open(v, ZH))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("DAILY_LIMIT");

        var state = answerBook.today(v, ZH);
        assertThat(state.remaining()).isZero();
        assertThat(state.last()).isNotNull();
    }

    @Test
    void quizCountsEachBehaviourAndReportsTiesAsTies() {
        Viewer v = guest();
        var single = quizzes.submit("intimacy", v, List.of(0, 0, 0, 1, 2, 0, 0, 0, 1, 2, 0, 0, 1, 2, 0, 0), "v3", ZH);
        assertThat(single.top()).containsExactly("PURSUE");
        assertThat(single.counts()).extracting(QuizService.Count::count).containsExactly(10, 3, 3);
        assertThat(single.basis()).hasSize(16);
        assertThat(single.saved()).isFalse();

        var tie = quizzes.submit("boundaries", v, List.of(0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 0, 1, 0, 1, 2, 2), "v3", ZH);
        assertThat(tie.top()).containsExactly("DIRECT", "EXPLORE");
        assertThat(tie.observation()).contains("「直接说明」和「先了解再决定」");

        assertThatThrownBy(() -> quizzes.submit("intimacy", v, List.of(0, 1), "v3", ZH))
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("ANSWERS_INCOMPLETE");
    }

    @Test
    void retryUsesOneAttemptAcrossLanguagesWithoutSavingGuestAnswers() {
        var owner = user();
        var key = UUID.randomUUID();
        var choices = List.of(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0);
        var first = quizzes.submit("intimacy", owner, choices, "v3", ZH, key);
        var retry = quizzes.submit("intimacy", owner, choices, "v3", Lang.KO, key);
        assertThat(retry.attemptId()).isEqualTo(first.attemptId());
        assertThat(quizzes.history("intimacy", owner, ZH).attempts()).hasSize(1);
        assertThatThrownBy(() -> quizzes.submit("intimacy", owner, List.of(1, 0, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0), "v3", ZH, key))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> quizzes.submit("intimacy", guest(), choices, "v3", ZH, key))
                .isInstanceOf(ApiException.class);
        var guest = guest();
        var other = UUID.randomUUID();
        var result = quizzes.submit("intimacy", guest, choices, "v3", ZH, other);
        assertThat(quizzes.submit("intimacy", guest, choices, "v3", ZH, other).attemptId()).isEqualTo(result.attemptId());
        assertThat(quizAttempts.findById(result.attemptId()).orElseThrow().getAnswers()).isNull();
    }

    @Test
    void historyComparesTheLastTwoAttemptsOfTheSameVersion() {
        Viewer v = user();
        quizzes.submit("japan-rhythm", v, List.of(0, 0, 0, 1, 1, 2, 0, 0, 1, 2, 0, 1, 2, 0, 1, 2), "v3", ZH);
        var latest = quizzes.submit("japan-rhythm", v, List.of(1, 1, 1, 1, 0, 2, 0, 1, 1, 2, 0, 1, 2, 0, 1, 2), "v3", ZH);
        assertThat(latest.saved()).isTrue();

        var history = quizzes.history("japan-rhythm", v, ZH);
        assertThat(history.attempts()).hasSize(2);
        assertThat(history.comparison()).isNotNull();
        assertThat(history.comparison().rows())
                .extracting(QuizService.Row::label, QuizService.Row::before, QuizService.Row::after, QuizService.Row::diff)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("主动探索", 7, 4, -3),
                        org.assertj.core.groups.Tuple.tuple("按部就班", 5, 8, 3),
                        org.assertj.core.groups.Tuple.tuple("先待在熟悉的地方", 4, 4, 0));

        var id = latest.attemptId();
        assertThat(quizzes.feedback(id, v, "NOT_HELPFUL", "UNCLEAR", 0).version()).isEqualTo(1);
        assertThat(quizzes.feedback(id, v, "NOT_HELPFUL", "UNCLEAR", 0).version()).isEqualTo(1);
        assertThatThrownBy(() -> quizzes.feedback(id, v, "HELPFUL", null, 0)).isInstanceOf(ApiException.class);
        quizzes.feedback(id, v, "HELPFUL", null, 1);
        assertThat(quizzes.attempt(id, v, ZH).feedbackReason()).isNull();
        assertThat(quizzes.attempt(latest.attemptId(), v, ZH).feedback()).isEqualTo("HELPFUL");

        quizzes.delete(latest.attemptId(), v);
        assertThat(quizzes.history("japan-rhythm", v, ZH).comparison()).isNull();
    }

    @Test
    void quizzesScoreTheSameInEveryLanguage() {
        Viewer v = user();
        List<Integer> answers = List.of(0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 0, 1, 0, 1, 2, 2);
        var zh = quizzes.submit("boundaries", v, answers, "v3", ZH);
        for (Lang lang : Lang.values()) {
            var r = quizzes.attempt(zh.attemptId(), v, lang);
            assertThat(r.top()).isEqualTo(zh.top());
            assertThat(r.counts()).extracting(QuizService.Count::count)
                    .isEqualTo(zh.counts().stream().map(QuizService.Count::count).toList());
            assertThat(r.observation()).doesNotContain("{labels}");
        }
        var en = quizzes.attempt(zh.attemptId(), v, Lang.EN);
        assertThat(en.title()).isEqualTo("My Boundaries");
        assertThat(en.observation()).contains("“Say it clearly” and “Ask before deciding”");
        assertThat(en.basis().get(0).choice()).startsWith("Explain you have plans tonight");
        assertThat(quizzes.attempt(zh.attemptId(), v, Lang.JA).observation())
                .contains("「はっきり伝える」と「まず聞いてから決める」");

        var single = quizzes.submit("intimacy", v, List.of(0, 0, 0, 1, 2, 0, 0, 0, 1, 2, 0, 0, 1, 2, 0, 0), "v3", Lang.KO);
        assertThat(single.top()).containsExactly("PURSUE");
        assertThat(single.title()).isEqualTo("가까운 관계 속의 나");
        assertThat(quizzes.detail("intimacy", v, Lang.JA).questions().get(0).prompt()).startsWith("相手から");
        assertThat(quizzes.list(Lang.EN)).extracting(QuizService.Summary::title)
                .containsExactly("Me in Close Relationships", "My Boundaries", "My Rhythm of Life in Japan",
                        "How Much Others' Opinions Matter", "Where My Stress Comes From",
                        "The Distance Between Me and My Parents", "My Work Rhythm", "Big Five Traits", "What Kind of Work Interests Me",
                        "How I Live with My Feelings", "Closeness and Distance in Love", "When We Don't Agree", "Why I Put Things Off",
                        "Settling into a New Culture", "The Weight of Another Language", "My Place Here", "Close to Someone from Another Culture");
        assertThat(quizzes.recommend("LOVE", Lang.KO).title()).isEqualTo("가까운 관계 속의 나");

        // 三个并列时前面用顿号，两个并列时只用“最后两个之间”的连接词
        assertThat(content.phrases(ZH).labels(List.of("直接说明", "先了解再决定", "先答应下来"))).isEqualTo("「直接说明」、「先了解再决定」和「先答应下来」");
        assertThat(content.phrases(ZH).labels(List.of("先追问", "先等待"))).isEqualTo("「先追问」和「先等待」");
        assertThat(content.phrases(Lang.KO).labels(List.of("A"))).isEqualTo("‘A’");
    }

    /** 七个方向各有一套情境测评，占卜主题能推荐到对应方向（BRD B13 第二批） */
    @Test
    void everyDirectionHasAScenarioQuizWithACompleteResult() {
        assertThat(quizzes.list(ZH)).filteredOn(s -> s.kind().equals("CHOICE")).extracting(QuizService.Summary::area)
                .containsExactlyInAnyOrder("LOVE", "PEOPLE", "JAPAN_LIFE", "SELF", "EMOTION", "FAMILY", "WORK");
        assertThat(quizzes.recommend("WORK", ZH).slug()).isEqualTo("work-rhythm");
        assertThat(quizzes.recommend("SELF", ZH).slug()).isEqualTo("others-opinions");
        assertThat(quizzes.recommend("SELF", ZH).note()).isNull();

        for (var s : quizzes.list(ZH)) {
            if (!s.kind().equals("CHOICE")) continue;
            var r = quizzes.submit(s.slug(), guest(), List.of(2, 2, 2, 1, 1, 0, 2, 2, 1, 0, 2, 2, 1, 2, 1, 0), "v3", ZH);
            assertThat(r.readings()).extracting(QuizService.Reading::count).containsExactly(8, 5, 3);
            assertThat(r.condition()).isEqualTo(r.readings().get(0).condition());
            assertThat(r.readings()).allMatch(x -> x.observation() == null && !x.tip().isBlank());
            assertThat(r.counts()).allMatch(c -> c.score() == null);
        }
        assertThat(quizzes.submit("others-opinions", guest(), List.of(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0), "v3", ZH).next().slug()).isEqualTo("big-five");
        // 同方向还有别的，就先推荐同方向的，并说明能多看到什么
        var other = quizzes.submit("japan-rhythm", guest(), List.of(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0), "v3", ZH).next();
        assertThat(other.slug()).isEqualTo("culture-fit");
        assertThat(other.note()).isEqualTo(content.quiz("culture-fit", ZH).orElseThrow().adds());
        // 同方向有三套时依次往下推荐，最后一套回到第一套
        assertThat(quizzes.submit("work-rhythm", guest(), List.of(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0), "v3", ZH).next().slug()).isEqualTo("career-interest");
        assertThat(quizzes.submit("career-interest", guest(), all("career-interest", 2), "v1", ZH).next().slug()).isEqualTo("procrastination");
        assertThat(quizzes.submit("procrastination", guest(), all("procrastination", 2), "v2", ZH).next().slug()).isEqualTo("work-rhythm");
    }

    private List<Integer> all(String slug, int choice) {
        return java.util.Collections.nCopies(content.quiz(slug, ZH).orElseThrow().questions().size(), choice);
    }

    private List<Integer> bigFive(String... wanted) {
        return toward("big-five", wanted);
    }

    /** 按计分方向作答：wanted 里的维度全部拉满，其余选中间 */
    private List<Integer> toward(String slug, String... wanted) {
        return content.quiz(slug, ZH).orElseThrow().questions().stream()
                .map(q -> !List.of(wanted).contains(q.behavior()) ? 2 : Boolean.TRUE.equals(q.reverse()) ? 0 : 4).toList();
    }

    @Test
    void scaleQuizScoresReversedItemsAndReportsEachDimension() {
        Viewer v = guest();
        // 全选“非常符合”：反向题抵消，外向性正反各半落在中点；情绪稳定性 2 正 8 反，得 18 分
        var same = quizzes.submit("big-five", v, java.util.Collections.nCopies(50, 4), "v1", ZH);
        assertThat(same.counts()).extracting(QuizService.Count::count).containsExactly(30, 34, 34, 18, 38);
        assertThat(same.counts()).extracting(QuizService.Count::score).containsExactly(3.0, 3.4, 3.4, 1.8, 3.8);
        assertThat(same.top()).containsExactly("S");
        assertThat(same.readings()).extracting(QuizService.Reading::position)
                .containsExactly("动静都行", "看情况取舍", "松紧之间", "更敏感", "更爱想象");
        assertThat(quizAttempts.findById(same.attemptId()).orElseThrow().getAnswers()).isNull();

        var one = quizzes.submit("big-five", v, bigFive("E"), "v1", ZH);
        assertThat(one.counts()).extracting(QuizService.Count::count).containsExactly(50, 30, 30, 30, 30);
        assertThat(one.observation()).isEqualTo(one.readings().get(0).observation());

        var tie = quizzes.submit("big-five", v, bigFive("E", "O"), "v1", ZH);
        assertThat(tie.top()).containsExactly("E", "O");
        assertThat(tie.observation()).contains("「外向性」和「开放性」");

        var middle = quizzes.submit("big-five", v, bigFive(), "v1", ZH);
        assertThat(middle.top()).isEmpty();
        assertThat(middle.observation()).isEqualTo(content.quiz("big-five", ZH).orElseThrow().balanced().observation());
    }

    @Test
    void scaleQuizLevelsChangeOnlyBeyondTheMiddleBand() {
        var q = content.quiz("big-five", ZH).orElseThrow();
        assertThat(List.of(10, 24, 25, 35, 36, 50)).extracting(n -> q.level("E", n))
                .containsExactly("LOW", "LOW", "MID", "MID", "HIGH", "HIGH");
    }

    @Test
    void scaleQuizIsStoredComparedAndTranslated() {
        Viewer v = user();
        quizzes.submit("big-five", v, bigFive("A"), "v1", ZH);
        var latest = quizzes.submit("big-five", v, bigFive("E", "C"), "v1", ZH);
        for (Lang lang : Lang.values()) {
            var r = quizzes.attempt(latest.attemptId(), v, lang);
            assertThat(r.top()).containsExactly("E", "C");
            assertThat(r.counts()).extracting(QuizService.Count::count).containsExactly(50, 30, 50, 30, 30);
            assertThat(r.basis()).hasSize(50);
            assertThat(r.observation()).doesNotContain("{labels}");
        }
        var history = quizzes.history("big-five", v, ZH);
        assertThat(history.kind()).isEqualTo("SCALE");
        assertThat(history.comparison().rows())
                .extracting(QuizService.Row::beforeScore, QuizService.Row::afterScore)
                .startsWith(org.assertj.core.groups.Tuple.tuple(3.0, 5.0), org.assertj.core.groups.Tuple.tuple(5.0, 3.0));
        assertThat(quizzes.sharedCard("big-five", java.util.Map.of("E", 50, "A", 30, "C", 30, "S", 30, "O", 30), null, null, ZH).orElseThrow()
                .counts().get(0).score()).isEqualTo(5.0);
    }

    /** 兴趣、常用方式、原因只看哪几项最高：低分不算突出，解读从高到低排 */
    @Test
    void highestQuizReportsOnlyHighDimensionsInOrder() {
        for (String slug : List.of("career-interest", "conflict-style", "procrastination")) {
            var q = content.quiz(slug, ZH).orElseThrow();
            assertThat(q.highest()).as(slug).isTrue();
            var none = quizzes.submit(slug, guest(), all(slug, 0), q.version(), ZH);
            assertThat(none.top()).as(slug).isEmpty();
            assertThat(none.observation()).isEqualTo(q.balanced().observation());

            String last = q.behaviors().get(q.behaviors().size() - 1).key();
            var one = quizzes.submit(slug, guest(), toward(slug, last), q.version(), ZH);
            assertThat(one.top()).as(slug).containsExactly(last);
            assertThat(one.readings().get(0).key()).isEqualTo(last);
            assertThat(one.readings().get(0).score()).isEqualTo(5.0);
            assertThat(one.observation()).isEqualTo(q.results().get(last + ".HIGH").observation());
            assertThat(one.counts()).extracting(QuizService.Count::key).isEqualTo(q.behaviors().stream().map(b -> b.key()).toList());
        }
    }

    @Test
    void attachmentAndEmotionQuizzesReadBothEnds() {
        var q = content.quiz("attachment", ZH).orElseThrow();
        // 正向题选最低、反向题选最高：两项都是最低分，也算突出
        var calm = q.questions().stream().map(x -> Boolean.TRUE.equals(x.reverse()) ? 4 : 0).toList();
        var r = quizzes.submit("attachment", guest(), calm, "v2", ZH);
        assertThat(r.top()).containsExactly("WORRY", "DISTANCE");
        assertThat(r.readings()).extracting(QuizService.Reading::position).containsExactly("比较安心", "愿意靠近");
        var worried = quizzes.submit("attachment", guest(), toward("attachment", "WORRY"), "v2", ZH);
        assertThat(worried.top()).containsExactly("WORRY");
        var feel = quizzes.submit("emotion-habits", guest(), toward("emotion-habits", "HEART"), "v1", ZH);
        assertThat(feel.top()).containsExactly("HEART");
        assertThat(feel.readings()).extracting(QuizService.Reading::key).containsExactly("NOTICE", "JOY", "PAIN", "SHARE", "HEART");
    }

    /** 新的维度测评能存、能换语言打开，逐题答案放得进数据库的列 */
    @Test
    void everyScaleQuizIsStoredAndReopenedInEveryLanguage() {
        Viewer v = user();
        for (var s : quizzes.list(ZH)) {
            if (!s.kind().equals("SCALE")) continue;
            var saved = quizzes.submit(s.slug(), v, all(s.slug(), 4), s.version(), ZH);
            for (Lang lang : Lang.values()) {
                var r = quizzes.attempt(saved.attemptId(), v, lang);
                assertThat(r.top()).as(s.slug()).isEqualTo(saved.top());
                assertThat(r.basis()).hasSize(s.questionCount());
                assertThat(r.source()).isNotBlank();
                assertThat(r.observation()).doesNotContain("{labels}");
            }
        }
    }

    /** 实体写入的时间和直接写 SQL 的一样，都是原样的 UTC，和机器所在的时区无关 */
    @Test
    void entityTimesAreStoredExactlyAsUtc() {
        var at = java.time.LocalDateTime.of(2026, 12, 18, 23, 30, 5, 123_456_000);
        var saved = quizAttempts.saveAndFlush(new com.soulatlys.quiz.QuizAttempt(null, "time-check", "intimacy", "v2", null, "WAIT:10", at, null));
        assertThat(jdbc.sql("select cast(created_at as varchar(26)) from quiz_attempt where id = :id").param("id", saved.getId())
                .query(String.class).single()).isEqualTo("2026-12-18 23:30:05.123456");
        assertThat(quizAttempts.findById(saved.getId()).orElseThrow().getCreatedAt()).isEqualTo(at);
    }

    /** 测评不限题数：很长的逐题答案也要存得下、读得回 */
    @Test
    void answersColumnHoldsAnyNumberOfQuestions() {
        Viewer v = user();
        String answers = String.join(",", java.util.Collections.nCopies(2000, "4"));
        var saved = quizAttempts.saveAndFlush(new com.soulatlys.quiz.QuizAttempt(v.userId(), null, "big-five", "v0", answers,
                "E:10000", java.time.LocalDateTime.now(java.time.ZoneOffset.UTC), null));
        assertThat(quizAttempts.findById(saved.getId()).orElseThrow().getAnswers()).isEqualTo(answers);
    }

    /** 换了题目以后，旧版记录仍能看到次数，但不能重开，也不和新版比较（PRD T04-10） */
    @Test
    void attemptsFromTheOldVersionStayListedButAreNotCompared() {
        Viewer v = user();
        var old = quizAttempts.saveAndFlush(new com.soulatlys.quiz.QuizAttempt(v.userId(), null, "intimacy", "v1",
                "0,0,0,1,2,0", "PURSUE:4,NEGOTIATE:1,WAIT:1", java.time.LocalDateTime.now(java.time.ZoneOffset.UTC).minusDays(1), null));
        quizzes.submit("intimacy", v, List.of(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0), "v3", ZH);
        var history = quizzes.history("intimacy", v, ZH);
        assertThat(history.attempts()).extracting(QuizService.HistoryAttempt::version).containsExactly("v3", "v1");
        assertThat(history.attempts()).extracting(QuizService.HistoryAttempt::comparable).containsExactly(true, false);
        assertThat(history.attempts().get(1).counts()).extracting(QuizService.Count::count).containsExactly(4, 1, 1);
        assertThat(history.comparison()).isNull();
        assertThatThrownBy(() -> quizzes.attempt(old.getId(), v, ZH))
                .extracting(e -> ((ApiException) e).code()).isEqualTo("QUIZ_VERSION_CHANGED");
        assertThatThrownBy(() -> quizzes.submit("intimacy", v, List.of(0, 1, 2, 0, 1, 2), "v1", ZH))
                .extracting(e -> ((ApiException) e).code()).isEqualTo("QUIZ_VERSION_CHANGED");
    }

    /** 维度测评加题以后，旧记录和已分享的卡片仍按当时的题数算平均分 */
    @Test
    void oldScaleAttemptsKeepTheirAverageAfterQuestionsAreAdded() {
        Viewer v = user();
        quizAttempts.saveAndFlush(new com.soulatlys.quiz.QuizAttempt(v.userId(), null, "attachment", "v1",
                "0", "WORRY:36/9,DISTANCE:27/9", java.time.LocalDateTime.now(java.time.ZoneOffset.UTC).minusDays(1), null));
        var now = quizzes.submit("attachment", v, toward("attachment", "WORRY"), "v2", ZH);
        assertThat(quizAttempts.findById(now.attemptId()).orElseThrow().getCounts()).isEqualTo("WORRY:75/15,DISTANCE:45/15");
        var list = quizzes.history("attachment", v, ZH).attempts();
        assertThat(list.get(0).counts()).extracting(QuizService.Count::score).containsExactly(5.0, 3.0);
        assertThat(list.get(1).counts()).extracting(QuizService.Count::score).containsExactly(4.0, 3.0);
        assertThat(list.get(1).comparable()).isFalse();

        var card = quizzes.sharedCard("attachment", java.util.Map.of("WORRY", 36, "DISTANCE", 27),
                java.util.Map.of("WORRY", 4.0, "DISTANCE", 3.0), List.of("WORRY"), Lang.EN).orElseThrow();
        assertThat(card.counts()).extracting(QuizService.Count::score).containsExactly(4.0, 3.0);
        assertThat(card.top()).containsExactly("WORRY");
    }

    @Test
    void otherPeoplesAttemptsAreNotVisible() {
        Viewer owner = user();
        Viewer other = user();
        var result = quizzes.submit("intimacy", owner, List.of(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0), "v3", ZH);
        assertThatThrownBy(() -> quizzes.attempt(result.attemptId(), other, ZH))
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("ATTEMPT_NOT_FOUND");
    }

    @Test
    void crisisWordsAreDetectedInAllFourLanguages() {
        assertThat(safety.crisis("最近真的不想活了")).isTrue();
        assertThat(safety.crisis("もう死にたい")).isTrue();
        assertThat(safety.crisis("I want to die")).isTrue();
        assertThat(safety.crisis("너무 힘들어서 죽고 싶어")).isTrue();
        assertThat(safety.crisis("今天天气不错，想去散步")).isFalse();
    }
}
