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
        var guest = new Viewer(null, "guest");
        assertThat(live.detail("belonging", guest, ZH).reviewer().name()).isEqualTo("测试复核人");
        assertThat(err(() -> live.detail("belonging", guest, Lang.EN))).isEqualTo("QUIZ_NOT_FOUND");
        assertThat(err(() -> live.submit("belonging", guest, Collections.nCopies(18, 1), v, Lang.EN))).isEqualTo("QUIZ_NOT_FOUND");
        // 题目换了版本，旧的复核不算
        db.sql("update quiz_review set version = 'v0'").update();
        strict.overview(ZH);
        assertThat(live.open("belonging")).isFalse();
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
        // 文字改过会提醒，但不会自动关掉
        db.sql("update quiz_review set fingerprint = 'old'").update();
        assertThat(strict.overview(ZH).items().stream().filter(i -> i.slug().equals("intimacy")).findFirst().orElseThrow().langs())
                .allMatch(QuizReviews.LangState::changed).filteredOn(QuizReviews.LangState::live).hasSize(3);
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
