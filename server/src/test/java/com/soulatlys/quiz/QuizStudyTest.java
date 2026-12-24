package com.soulatlys.quiz;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import java.util.Collections;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 适应报告：没有单独同意的一律不算，撤回和删除后马上不算，人数不够不给平均值 */
@SpringBootTest
class QuizStudyTest {

    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired ContentService content;
    @Autowired QuizService quizzes;
    @Autowired QuizStudy study;
    @Autowired QuizReviewController ops;
    @Autowired com.soulatlys.privacy.PrivacyController privacy;
    @Autowired JdbcClient db;

    @AfterEach
    void clean() {
        db.sql("update quiz_attempt set study_at = null, study_lang = null").update();
    }

    private Viewer user(String roles) {
        var u = new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "ja", times.nowUtc());
        u.setRoles(roles);
        return new Viewer(users.save(u).getId(), null);
    }

    private QuizService.Result take(String slug, Viewer viewer, int pick) {
        var q = content.quiz(slug, Lang.JA).orElseThrow();
        return quizzes.submit(slug, viewer, Collections.nCopies(q.questions().size(), pick), q.version(), Lang.JA);
    }

    private QuizStudy.Group group(String slug, Lang lang, int min) {
        return study.summary(Lang.JA, min).items().stream().filter(i -> i.slug().equals(slug)).findFirst().orElseThrow()
                .groups().stream().filter(g -> g.lang().equals(lang.tag())).findFirst().orElseThrow();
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
    void nothingIsCountedWithoutConsentAndOnlyFiveQuizzesAsk() {
        var me = user("");
        var mine = take("belonging", me, 2);
        assertThat(mine.study()).isFalse();
        assertThat(take("intimacy", me, 1).study()).isNull();
        var guest = new Viewer(null, "study-" + UUID.randomUUID());
        var anonymous = take("belonging", guest, 2);
        assertThat(anonymous.study()).isNull();
        assertThat(group("belonging", Lang.JA, 1).people()).isZero();

        assertThat(err(() -> study.agree(anonymous.attemptId(), guest, true, Lang.JA))).isEqualTo("LOGIN_REQUIRED");
        assertThat(err(() -> study.agree(anonymous.attemptId(), me, true, Lang.JA))).isEqualTo("ATTEMPT_NOT_FOUND");
        assertThat(err(() -> study.agree(mine.attemptId(), user(""), true, Lang.JA))).isEqualTo("ATTEMPT_NOT_FOUND");
        assertThat(err(() -> study.agree(take("intimacy", me, 1).attemptId(), me, true, Lang.JA))).isEqualTo("ATTEMPT_NOT_FOUND");
        assertThat(group("belonging", Lang.JA, 1).people()).isZero();
    }

    @Test
    void consentCanBeTakenBackAndDeletingRemovesItToo() {
        var me = user("");
        var a = take("belonging", me, 2);
        study.agree(a.attemptId(), me, true, Lang.KO);
        study.agree(a.attemptId(), me, true, Lang.JA);
        assertThat(quizzes.attempt(a.attemptId(), me, Lang.JA).study()).isTrue();
        // 按第一次同意时的语言算，重复提交不改
        assertThat(group("belonging", Lang.KO, 1).people()).isEqualTo(1);
        assertThat(group("belonging", Lang.JA, 1).people()).isZero();
        study.agree(a.attemptId(), me, false, Lang.JA);
        assertThat(quizzes.attempt(a.attemptId(), me, Lang.JA).study()).isFalse();
        assertThat(group("belonging", Lang.KO, 1).people()).isZero();
        study.agree(a.attemptId(), me, true, Lang.JA);
        quizzes.delete(a.attemptId(), me);
        assertThat(group("belonging", Lang.JA, 1).people()).isZero();
    }

    /** 题目换了版本，结果页打不开了，也能在隐私中心看到并撤回 */
    @Test
    void consentOnAnOldVersionCanStillBeSeenAndTakenBackInThePrivacyCentre() {
        var me = user("");
        long id = take("belonging", me, 2).attemptId();
        study.agree(id, me, true, Lang.JA);
        db.sql("update quiz_attempt set quiz_version = 'v0', answers = '1' where id = :id").param("id", id).update();
        assertThat(err(() -> quizzes.attempt(id, me, Lang.JA))).isEqualTo("QUIZ_VERSION_CHANGED");
        assertThat(privacy.permits(me, Lang.JA).study()).singleElement()
                .matches(a -> a.attemptId() == id && a.title().equals(content.quiz("belonging", Lang.JA).orElseThrow().title()));
        assertThat(privacy.permits(user(""), Lang.JA).study()).isEmpty();
        study.agree(id, me, false, Lang.JA);
        assertThat(privacy.permits(me, Lang.JA).study()).isEmpty();
    }

    @Test
    void onePersonCountsOnceAndSmallGroupsShowNoAverages() {
        var first = user("");
        var second = user("");
        var old = take("japan-rhythm", first, 0);
        var latest = take("japan-rhythm", first, 1);
        var other = take("japan-rhythm", second, 1);
        study.agree(old.attemptId(), first, true, Lang.JA);
        study.agree(latest.attemptId(), first, true, Lang.JA);
        assertThat(group("japan-rhythm", Lang.JA, 2)).satisfies(g -> {
            assertThat(g.people()).isEqualTo(1);
            assertThat(g.averages()).isEmpty();
        });
        study.agree(other.attemptId(), second, true, Lang.JA);
        var shown = group("japan-rhythm", Lang.JA, 2);
        assertThat(shown.people()).isEqualTo(2);
        // 两个人答得一样，平均值就是其中一个人的占比；旧的那次不算
        var expected = latest.counts().stream().map(c -> new QuizStudy.Average(c.label(), Math.round(1000.0 * c.count() / latest.basis().size()) / 10.0)).toList();
        assertThat(shown.averages()).isEqualTo(expected);
        assertThat(group("japan-rhythm", Lang.JA, QuizStudy.MIN_PEOPLE).averages()).isEmpty();
    }

    @Test
    void onlyEditorsSeeTheSummary() {
        assertThat(ops.study(user("EDITOR"), Lang.JA).items()).extracting(QuizStudy.Item::slug).containsExactlyInAnyOrderElementsOf(QuizStudy.SLUGS);
        assertThat(err(() -> ops.study(user("MODERATOR"), Lang.JA))).isEqualTo("FORBIDDEN");
    }
}
