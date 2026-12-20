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

    @Test
    void unreviewedQuizzesAreUnavailableOutsidePreview() {
        var gated = new QuizService(content, quizAttempts, times,
                new com.soulatlys.config.AppConfig.AppProperties(false, true, 30, 1, false, false));
        for (var lang : Lang.values()) {
            assertThat(gated.list(lang)).filteredOn(s -> content.quiz(s.slug(), lang).orElseThrow().reviewer() == null)
                    .allMatch(s -> !s.open());
        }
    }
    @Autowired AuthService auth;
    @Autowired SafetyService safety;
    @Autowired LenormandService lenormand;
    @Autowired LotService lots;
    @Autowired ContentService content;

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
        assertThat(work.recommendation().note()).contains("还在准备");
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
        assertThat(first.lot().number()).isBetween(1, 24);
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
        assertThat(seen).allMatch(n -> n >= 1 && n <= 24).hasSizeGreaterThan(12);
    }

    /** 占卜内容不写“凶”“灾”“注定”等断言（PRD“占卜的共同规则”）。新增的签文和配对文案逐条检查 */
    @Test
    void newDivinationTextAvoidsFatalisticWords() {
        var banned = java.util.Map.of(
                ZH, List.of("凶", "灾", "注定", "命中"),
                Lang.JA, List.of("凶", "災", "運命", "宿命"),
                Lang.EN, List.of("doom", "curse", "misfortune", "destined", "fate"),
                Lang.KO, List.of("재앙", "숙명", "운명", "불운"));
        banned.forEach((lang, words) -> {
            var texts = new java.util.ArrayList<String>();
            content.lots(lang).forEach(l -> texts.addAll(List.of(l.term(), l.verse(), l.wish(), l.people(), l.work(), l.step())));
            content.match(lang).pairs().values().forEach(p -> texts.addAll(List.of(p.title(), p.rhythm(), p.friction(), p.tip())));
            for (String text : texts) {
                for (String word : words) {
                    assertThat(text.toLowerCase()).as(lang + " 文案不应出现「" + word + "」：" + text).doesNotContain(word);
                }
            }
        });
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
        assertThat(tarot.today(v, Theme.WORK, Lang.EN).recommendation().note()).startsWith("Self-checks");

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
        var single = quizzes.submit("intimacy", v, List.of(0, 0, 0, 1, 2, 0), "v1", ZH);
        assertThat(single.top()).containsExactly("PURSUE");
        assertThat(single.counts()).extracting(QuizService.Count::count).containsExactly(4, 1, 1);
        assertThat(single.basis()).hasSize(6);
        assertThat(single.saved()).isFalse();

        var tie = quizzes.submit("boundaries", v, List.of(0, 0, 1, 1, 2, 2), "v1", ZH);
        assertThat(tie.top()).containsExactly("DIRECT", "EXPLORE", "ACCEPT");
        assertThat(tie.observation()).contains("「直接说明」、「先了解再决定」和「先答应下来」");

        assertThatThrownBy(() -> quizzes.submit("intimacy", v, List.of(0, 1), "v1", ZH))
                .extracting(e -> ((ApiException) e).code())
                .isEqualTo("ANSWERS_INCOMPLETE");
    }

    @Test
    void retryUsesOneAttemptAcrossLanguagesWithoutSavingGuestAnswers() {
        var owner = user();
        var key = UUID.randomUUID();
        var choices = List.of(0, 1, 2, 0, 1, 2);
        var first = quizzes.submit("intimacy", owner, choices, "v1", ZH, key);
        var retry = quizzes.submit("intimacy", owner, choices, "v1", Lang.KO, key);
        assertThat(retry.attemptId()).isEqualTo(first.attemptId());
        assertThat(quizzes.history("intimacy", owner, ZH).attempts()).hasSize(1);
        assertThatThrownBy(() -> quizzes.submit("intimacy", owner, List.of(1, 0, 2, 0, 1, 2), "v1", ZH, key))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> quizzes.submit("intimacy", guest(), choices, "v1", ZH, key))
                .isInstanceOf(ApiException.class);
        var guest = guest();
        var other = UUID.randomUUID();
        var result = quizzes.submit("intimacy", guest, choices, "v1", ZH, other);
        assertThat(quizzes.submit("intimacy", guest, choices, "v1", ZH, other).attemptId()).isEqualTo(result.attemptId());
        assertThat(quizAttempts.findById(result.attemptId()).orElseThrow().getAnswers()).isNull();
    }

    @Test
    void historyComparesTheLastTwoAttemptsOfTheSameVersion() {
        Viewer v = user();
        quizzes.submit("japan-rhythm", v, List.of(0, 0, 0, 1, 1, 2), "v1", ZH);
        var latest = quizzes.submit("japan-rhythm", v, List.of(1, 1, 1, 1, 0, 2), "v1", ZH);
        assertThat(latest.saved()).isTrue();

        var history = quizzes.history("japan-rhythm", v, ZH);
        assertThat(history.attempts()).hasSize(2);
        assertThat(history.comparison()).isNotNull();
        assertThat(history.comparison().rows())
                .extracting(QuizService.Row::label, QuizService.Row::before, QuizService.Row::after, QuizService.Row::diff)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("主动探索", 3, 1, -2),
                        org.assertj.core.groups.Tuple.tuple("按部就班", 2, 4, 2),
                        org.assertj.core.groups.Tuple.tuple("先待在熟悉的地方", 1, 1, 0));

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
        List<Integer> answers = List.of(0, 0, 1, 1, 2, 2);
        var zh = quizzes.submit("boundaries", v, answers, "v1", ZH);
        for (Lang lang : Lang.values()) {
            var r = quizzes.attempt(zh.attemptId(), v, lang);
            assertThat(r.top()).isEqualTo(zh.top());
            assertThat(r.counts()).extracting(QuizService.Count::count)
                    .isEqualTo(zh.counts().stream().map(QuizService.Count::count).toList());
            assertThat(r.observation()).doesNotContain("{labels}");
        }
        var en = quizzes.attempt(zh.attemptId(), v, Lang.EN);
        assertThat(en.title()).isEqualTo("My Boundaries");
        assertThat(en.observation()).contains("“Say it clearly”, “Ask before deciding” and “Say yes for now”");
        assertThat(en.basis().get(0).choice()).startsWith("Explain you have plans tonight");
        assertThat(quizzes.attempt(zh.attemptId(), v, Lang.JA).observation())
                .contains("「はっきり伝える」、「まず聞いてから決める」と「ひとまず引き受ける」");

        var single = quizzes.submit("intimacy", v, List.of(0, 0, 0, 1, 2, 0), "v1", Lang.KO);
        assertThat(single.top()).containsExactly("PURSUE");
        assertThat(single.title()).isEqualTo("가까운 관계 속의 나");
        assertThat(quizzes.detail("intimacy", v, Lang.JA).questions().get(0).prompt()).startsWith("相手から");
        assertThat(quizzes.list(Lang.EN)).extracting(QuizService.Summary::title)
                .containsExactly("Me in Close Relationships", "My Boundaries", "My Rhythm of Life in Japan");
        assertThat(quizzes.recommend("LOVE", Lang.KO).title()).isEqualTo("가까운 관계 속의 나");

        // 两个并列时只用“最后两个之间”的连接词
        assertThat(content.phrases(ZH).labels(List.of("先追问", "先等待"))).isEqualTo("「先追问」和「先等待」");
        assertThat(content.phrases(Lang.KO).labels(List.of("A"))).isEqualTo("‘A’");
    }

    @Test
    void otherPeoplesAttemptsAreNotVisible() {
        Viewer owner = user();
        Viewer other = user();
        var result = quizzes.submit("intimacy", owner, List.of(0, 1, 2, 0, 1, 2), "v1", ZH);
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
