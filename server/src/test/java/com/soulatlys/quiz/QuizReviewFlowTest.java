package com.soulatlys.quiz;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.pair.PairService;
import com.soulatlys.quiz.QuizReviews.Conclusion;
import com.soulatlys.quiz.QuizReviews.Request;
import com.soulatlys.quiz.QuizReviews.State;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 测评复核和发布：没有复核不开放，按版本和语言生效，可以临时下线 */
@SpringBootTest
class QuizReviewFlowTest {

    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired ContentService content;
    @Autowired QuizAttemptRepository attempts;
    @Autowired QuizService quizzes;
    @Autowired QuizReviews reviews;
    @Autowired QuizReviewController api;
    @Autowired PairService pairs;
    @Autowired JdbcClient db;

    private static final Lang ZH = Lang.ZH_HANS;

    /** 和正式环境一样：必须复核 */
    private QuizReviews strict;
    private QuizService live;

    @BeforeEach
    void production() {
        strict = new QuizReviews(db, times, content, new AppProperties(false, true, 30, 4, false, false));
        live = new QuizService(content, attempts, times, strict);
    }

    @AfterEach
    void clean() {
        db.sql("delete from quiz_review").update();
        db.sql("delete from quiz_pause").update();
        reviews.overview(ZH);
    }

    private Viewer user(String roles) {
        var u = new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc());
        u.setRoles(roles);
        return new Viewer(users.save(u).getId(), null);
    }

    private Request approve(String version, String... langs) {
        return new Request(version, List.of(langs), "测试复核人", "临床心理师（测试）", times.today().toString(), Conclusion.APPROVED, null, true);
    }

    private static String err(Runnable r) {
        try {
            r.run();
            return null;
        } catch (ApiException e) {
            return e.code();
        }
    }

    @Test
    void aQuizOpensOnlyInTheReviewedLanguagesAndVersion() {
        long editor = user("EDITOR").userId();
        String v = content.quiz("belonging", ZH).orElseThrow().version();
        assertThat(live.list(ZH)).noneMatch(QuizService.Summary::open);
        strict.record(editor, "belonging", approve(v, "zh-Hans", "ja"));
        assertThat(live.list(ZH)).filteredOn(QuizService.Summary::open).extracting(QuizService.Summary::slug).containsExactly("belonging");
        assertThat(live.list(Lang.JA)).anyMatch(QuizService.Summary::open);
        assertThat(live.list(Lang.EN)).noneMatch(QuizService.Summary::open);
        assertThat(live.open("belonging")).isTrue();
        // 搜索引擎只收录有真人复核的语言，结果说明也跟着开放
        assertThat(live.list(ZH)).filteredOn(QuizService.Summary::reviewed).extracting(QuizService.Summary::slug).containsExactly("belonging");
        assertThat(live.list(Lang.EN)).noneMatch(QuizService.Summary::reviewed);
        assertThat(live.outcomes("belonging", Lang.JA).outcomes()).hasSize(9).allSatisfy(o -> assertThat(o.key()).matches("[a-z]+-(low|mid|high)"));
        assertThat(err(() -> live.outcomes("belonging", Lang.EN))).isEqualTo("QUIZ_NOT_FOUND");
        assertThat(err(() -> live.outcomes("intimacy", ZH))).isEqualTo("QUIZ_NOT_FOUND");
        var guest = new Viewer(null, "guest");
        assertThat(live.detail("belonging", guest, ZH).reviewer().name()).isEqualTo("测试复核人");
        assertThat(err(() -> live.detail("belonging", guest, Lang.EN))).isEqualTo("QUIZ_NOT_FOUND");
        assertThat(err(() -> live.submit("belonging", guest, Collections.nCopies(18, 1), v, Lang.EN))).isEqualTo("QUIZ_NOT_FOUND");
        // 题目换了版本，旧的复核不算
        db.sql("update quiz_review set version = 'v0'").update();
        strict.overview(ZH);
        assertThat(live.open("belonging")).isFalse();
    }

    /** 每一次作答得到的解读，都能找到对应的结果说明，而且说的是同一段话 */
    @Test
    void everyReadingHasItsOwnPublicExplanation() {
        var guest = new Viewer(null, "outcome-" + UUID.randomUUID());
        for (var q : content.quizzes(Lang.JA)) {
            var known = quizzes.outcomes(q.slug(), Lang.JA).outcomes().stream().collect(java.util.stream.Collectors.toMap(QuizService.Outcome::key, o -> o));
            assertThat(known).hasSize(q.results().size());
            for (int pick : new int[] {0, 1, 2}) {
                var result = quizzes.submit(q.slug(), guest, Collections.nCopies(q.questions().size(), pick), q.version(), Lang.JA);
                assertThat(result.readings()).allSatisfy(r -> {
                    var o = known.get(r.outcome());
                    assertThat(o.condition()).isEqualTo(r.condition());
                    assertThat(o.label()).isEqualTo(r.position() == null ? r.label() : r.position());
                    assertThat(o.observation()).isNotBlank();
                });
            }
        }
    }

    @Test
    void theLatestConclusionDecidesAndPausingClosesEveryLanguage() {
        long editor = user("EDITOR").userId();
        strict.record(editor, "intimacy", approve("v3", "zh-Hans", "ja", "en", "ko"));
        strict.record(editor, "intimacy", new Request("v3", List.of("ja"), "测试复核人", "测试资质", times.today().toString(), Conclusion.CHANGES, "第 3 题需要修改", false));
        assertThat(live.open("intimacy", Lang.JA)).isFalse();
        assertThat(live.open("intimacy", ZH)).isTrue();
        var item = strict.overview(ZH).items().stream().filter(i -> i.slug().equals("intimacy")).findFirst().orElseThrow();
        assertThat(item.langs()).extracting(QuizReviews.LangState::state).containsExactly(State.APPROVED, State.CHANGES, State.APPROVED, State.APPROVED);
        assertThat(item.langs()).noneMatch(QuizReviews.LangState::changed);
        assertThat(item.history()).hasSize(2).first().satisfies(h -> assertThat(h.note()).isEqualTo("第 3 题需要修改"));
        strict.pause(editor, "intimacy", true);
        strict.pause(editor, "intimacy", true);
        assertThat(live.open("intimacy")).isFalse();
        strict.pause(editor, "intimacy", false);
        assertThat(live.open("intimacy", ZH)).isTrue();
        // 只动了标点、标题或介绍：提醒一下，不影响复核
        db.sql("update quiz_review set fingerprint = 'old'").update();
        assertThat(item("intimacy").langs()).allMatch(QuizReviews.LangState::changed).filteredOn(QuizReviews.LangState::live).hasSize(3);
    }

    private QuizReviews.Item item(String slug) {
        return strict.overview(ZH).items().stream().filter(i -> i.slug().equals(slug)).findFirst().orElseThrow();
    }

    private State state(String slug, Lang lang) {
        return item(slug).langs().stream().filter(l -> l.lang().equals(lang.tag())).findFirst().orElseThrow().state();
    }

    /** 版本没换，题目或解读的文字却改了：这种语言先关掉，编辑写明只是错别字才恢复 */
    @Test
    void changedWordingClosesOnlyThatLanguageUntilAnEditorConfirmsItWasATypo() {
        var editor = user("EDITOR");
        for (String slug : List.of("intimacy", "pair")) {
            strict.record(editor.userId(), slug, approve(slug.equals("pair") ? "v1" : "v3", "zh-Hans", "ja"));
            db.sql("update quiz_review_text set wording = 'old' where lang = 'ja'").update();
            assertThat(state(slug, Lang.JA)).isEqualTo(State.REWORDED);
            assertThat(state(slug, ZH)).isEqualTo(State.APPROVED);
        }
        assertThat(live.open("intimacy", Lang.JA)).isFalse();
        assertThat(live.open("intimacy", ZH)).isTrue();
        assertThat(strict.pairOpen(Lang.JA)).isFalse();
        // 复核人没看过现在的文字，不能再挂着名字，搜索引擎也不收录
        assertThat(strict.reviewer("intimacy", "v3", Lang.JA)).isEmpty();
        assertThat(strict.pairReviewed(Lang.JA)).isFalse();
        assertThat(strict.pairReviewed(ZH)).isTrue();

        assertThat(err(() -> strict.minor(editor.userId(), "intimacy", Lang.JA, " "))).isEqualTo("REVIEW_MINOR_REQUIRED");
        assertThat(err(() -> strict.minor(editor.userId(), "intimacy", ZH, "没有改过"))).isEqualTo("STATE_CHANGED");
        assertThat(err(() -> api.minor(user("SUPPORT"), "intimacy", new QuizReviewController.MinorRequest("ja", "错字"), ZH))).isEqualTo("FORBIDDEN");
        strict.minor(editor.userId(), "intimacy", Lang.JA, "第 2 题「連洛」改成「連絡」");
        assertThat(live.open("intimacy", Lang.JA)).isTrue();
        assertThat(strict.reviewer("intimacy", "v3", Lang.JA)).isPresent();
        assertThat(item("intimacy").history().getFirst().minors()).singleElement()
                .matches(m -> m.lang().equals("ja") && m.note().contains("連絡"));
    }

    /** 计分变了，四种语言都要重新复核，不能当成错别字放过 */
    @Test
    void changedScoringAlwaysNeedsANewReview() {
        long editor = user("EDITOR").userId();
        strict.record(editor, "intimacy", approve("v3", "zh-Hans", "ja"));
        db.sql("update quiz_review_text set rules = 'old'").update();
        assertThat(state("intimacy", ZH)).isEqualTo(State.REVISED);
        assertThat(live.open("intimacy")).isFalse();
        assertThat(err(() -> strict.minor(editor, "intimacy", ZH, "只是错别字"))).isEqualTo("STATE_CHANGED");
        strict.record(editor, "intimacy", approve("v3", "zh-Hans"));
        assertThat(live.open("intimacy", ZH)).isTrue();
        assertThat(live.open("intimacy", Lang.JA)).isFalse();

        // 早先登记的记录没有分开的指纹：正文一点没动才算
        db.sql("delete from quiz_review_text").update();
        assertThat(state("intimacy", ZH)).isEqualTo(State.APPROVED);
        db.sql("update quiz_review set fingerprint = 'old'").update();
        assertThat(state("intimacy", ZH)).isEqualTo(State.REVISED);
    }

    @Test
    void punctuationAndSpacesDoNotCountAsAChange() {
        assertThat(words("我会 先等一等。")).isEqualTo(words("我会先等一等，")).isNotEqualTo(words("我不会先等一等。"));
        assertThat(words("I'd wait 1–3 days.")).isEqualTo(words("I’d wait 1-3 days")).isNotEqualTo(words("I'd wait 13 days."));
        // 顺序由内容决定，和 Map 怎么放无关
        var a = new java.util.LinkedHashMap<String, String>();
        a.put("x", "一");
        a.put("y", "二");
        var b = new java.util.LinkedHashMap<String, String>();
        b.put("y", "二");
        b.put("x", "一");
        assertThat(words(a)).isEqualTo(words(b));
    }

    private static String words(Object value) {
        var out = new StringBuilder();
        QuizReviews.words(out, value);
        return out.toString();
    }

    @Test
    void anIncompleteReviewIsRefused() {
        long u = user("EDITOR").userId();
        String today = times.today().toString();
        assertThat(err(() -> strict.record(u, "intimacy", approve("v2", "ja")))).isEqualTo("QUIZ_VERSION_CHANGED");
        assertThat(err(() -> strict.record(u, "nothing", approve("v1", "ja")))).isEqualTo("QUIZ_NOT_FOUND");
        assertThat(err(() -> strict.record(u, "intimacy", approve("v3")))).isEqualTo("REVIEW_LANGS_REQUIRED");
        assertThat(err(() -> strict.record(u, "intimacy", approve("v3", "fr")))).isEqualTo("REVIEW_LANGS_REQUIRED");
        assertThat(err(() -> strict.record(u, "intimacy", new Request("v3", List.of("ja"), " ", "资质", today, Conclusion.APPROVED, null, true)))).isEqualTo("REVIEW_INCOMPLETE");
        assertThat(err(() -> strict.record(u, "intimacy", new Request("v3", List.of("ja"), "名", "资质", times.today().plusDays(1).toString(), Conclusion.APPROVED, null, true)))).isEqualTo("REVIEW_DATE_INVALID");
        assertThat(err(() -> strict.record(u, "intimacy", new Request("v3", List.of("ja"), "名", "资质", today, Conclusion.APPROVED, null, false)))).isEqualTo("REVIEW_CONSENT_REQUIRED");
        assertThat(err(() -> strict.record(u, "intimacy", new Request("v3", List.of("ja"), "名", "资质", today, Conclusion.CHANGES, " ", false)))).isEqualTo("REVIEW_NOTE_REQUIRED");
        assertThat(db.sql("select count(*) from quiz_review").query(Long.class).single()).isZero();
    }

    @Test
    void thePairTestFollowsTheSameRule() {
        long u = user("EDITOR").userId();
        assertThat(strict.pairOpen(ZH)).isFalse();
        strict.record(u, "pair", approve("v1", "zh-Hans"));
        assertThat(strict.pairOpen(ZH)).isTrue();
        assertThat(strict.pairOpen(Lang.KO)).isFalse();
        // 临时下线后不能发起，也不能用邀请链接作答
        assertThat(pairs.questions(ZH)).hasSize(18);
        reviews.pause(u, "pair", true);
        assertThat(pairs.open(ZH)).isFalse();
        assertThat(err(() -> pairs.questions(ZH))).isEqualTo("QUIZ_NOT_FOUND");
        assertThat(err(() -> pairs.create(user(""), PairService.Relation.FRIEND, "名", Collections.nCopies(18, 0), ZH))).isEqualTo("QUIZ_NOT_FOUND");
        assertThat(err(() -> pairs.invite(new Viewer(null, "g"), "x", ZH))).isEqualTo("QUIZ_NOT_FOUND");
    }

    @Test
    void onlyEditorsSeeTheReviewDesk() {
        assertThat(err(() -> api.list(user("SUPPORT,MODERATOR"), ZH))).isEqualTo("FORBIDDEN");
        assertThat(err(() -> api.record(user(""), "intimacy", approve("v3", "ja"), ZH))).isEqualTo("FORBIDDEN");
        assertThat(err(() -> api.pause(user("FINANCE"), "intimacy", new QuizReviewController.PauseRequest(true), ZH))).isEqualTo("FORBIDDEN");
        var editor = user("EDITOR");
        var all = api.list(editor, Lang.JA);
        assertThat(all.required()).isFalse();
        assertThat(all.items()).hasSize(18).allMatch(i -> i.langs().size() == 4 && i.history().isEmpty());
        for (var i : all.items()) {
            var sheet = api.sheet(editor, i.slug(), Lang.JA);
            if (i.slug().equals("pair")) assertThat(sheet.pair().parts()).isNotEmpty();
            else assertThat(sheet.report()).hasSameSizeAs(sheet.quiz().behaviors());
        }
    }
}
