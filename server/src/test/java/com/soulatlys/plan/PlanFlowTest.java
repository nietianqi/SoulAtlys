package com.soulatlys.plan;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.plan.PlanService.Feeling;
import com.soulatlys.plan.PlanService.Plan;
import com.soulatlys.plan.PlanService.State;
import com.soulatlys.privacy.PrivacyService;
import com.soulatlys.quiz.QuizReport;
import com.soulatlys.quiz.QuizService;
import java.time.Duration;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 七天计划：从报告领取、一天一步、跳过、提醒、再测一次的约定、清空 */
@SpringBootTest(properties = "app.stage=4")
@Import(TestClock.Config.class)
class PlanFlowTest {

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired PlanService plans;
    @Autowired PlanController api;
    @Autowired QuizService quizzes;
    @Autowired QuizReport reports;
    @Autowired ContentService content;
    @Autowired PrivacyService privacy;
    @Autowired JdbcClient db;

    private static final Lang ZH = Lang.ZH_HANS;

    @BeforeEach
    void freeze() {
        clock.freezeAtNoon();
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    private Viewer user() {
        return new Viewer(users.save(new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc())).getId(), null);
    }

    private long take(Viewer v, String slug) {
        int n = content.quiz(slug, ZH).orElseThrow().questions().size();
        return quizzes.submit(slug, v, Collections.nCopies(n, 0), null, ZH).attemptId();
    }

    /** 看广告解锁的报告只能看一天 */
    private Viewer unlocked(String slug) {
        var v = user();
        take(v, slug);
        db.sql("""
                        insert into unlock_grant (user_id, item, target, via, uses, used, revoked, created_at, expires_at)
                        values (:u, 'REPORT', :t, 'AD', 0, 0, false, :now, :until)""")
                .param("u", v.userId()).param("t", slug).param("now", times.nowUtc()).param("until", times.nowUtc().plusHours(24)).update();
        return v;
    }

    private static String err(Runnable run) {
        try {
            run.run();
        } catch (ApiException e) {
            return e.code();
        }
        throw new AssertionError("应当返回业务错误");
    }

    private Plan done(Viewer v, Plan p, int day) {
        return plans.mark(v, p.id(), day, State.DONE, Feeling.EASIER, "第 " + day + " 天", ZH);
    }

    private void tomorrow() {
        clock.advance(Duration.ofDays(1));
    }

    private long notices(Viewer v, String kind) {
        return db.sql("select count(*) from notification where user_id = :u and kind = :k").param("u", v.userId()).param("k", kind).query(Long.class).single();
    }

    @Test
    void onlySomeoneWhoCanOpenTheReportClaimsAPlanAndItOutlivesTheReport() {
        var guest = new Viewer(null, "guest");
        assertThat(err(() -> plans.start(guest, "intimacy", null, ZH))).isEqualTo("LOGIN_REQUIRED");
        var other = user();
        take(other, "intimacy");
        assertThat(err(() -> plans.start(other, "intimacy", null, ZH))).isEqualTo("UNLOCK_REQUIRED");

        var v = unlocked("intimacy");
        var p = plans.start(v, "intimacy", null, ZH);
        assertThat(p.days()).hasSize(7).extracting(PlanService.Day::kind).containsExactlyElementsOf(QuizReport.KINDS);
        assertThat(p.next()).isEqualTo(1);
        assertThat(p.ready()).isTrue();
        assertThat(plans.start(v, "intimacy", null, ZH).id()).isEqualTo(p.id());
        clock.advance(Duration.ofDays(3));
        assertThat(err(() -> reports.report("intimacy", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        assertThat(done(v, p, 1).days().getFirst().note()).isEqualTo("第 1 天");
        assertThat(err(() -> plans.get(other, p.id(), ZH))).isEqualTo("PLAN_NOT_FOUND");
        assertThat(err(() -> done(other, p, 2))).isEqualTo("PLAN_NOT_FOUND");
    }

    @Test
    void thePlanMatchesTheReportInEveryLanguageForEveryQuiz() {
        for (var q : content.quizzes(ZH)) {
            if (!quizzes.open(q.slug())) continue;
            var v = unlocked(q.slug());
            var p = plans.start(v, q.slug(), null, ZH);
            for (var lang : Lang.values()) {
                var report = reports.report(q.slug(), null, v, lang);
                var days = plans.get(v, p.id(), lang).days();
                assertThat(days).extracting(PlanService.Day::text).isEqualTo(report.plan().stream().map(QuizReport.Day::text).toList());
                assertThat(days.subList(1, 5)).allSatisfy(d -> {
                    assertThat(d.label()).isNotBlank();
                    assertThat(d.text()).isNotBlank();
                });
            }
        }
    }

    @Test
    void oneDayPerDateWhileSkippingAndPausesAreFine() {
        var v = unlocked("intimacy");
        var p = plans.start(v, "intimacy", null, ZH);
        assertThat(err(() -> done(v, p, 2))).isEqualTo("PLAN_DAY_CLOSED");
        var one = done(v, p, 1);
        assertThat(one.next()).isEqualTo(2);
        assertThat(one.ready()).isFalse();
        assertThat(err(() -> done(v, p, 2))).isEqualTo("PLAN_DAY_CLOSED");
        // 今天这一天的感受可以改
        assertThat(plans.mark(v, p.id(), 1, State.DONE, Feeling.HARDER, " ", ZH).days().getFirst()).satisfies(d -> {
            assertThat(d.feeling()).isEqualTo(Feeling.HARDER);
            assertThat(d.note()).isNull();
        });
        clock.advance(Duration.ofDays(20));
        // 跳过以后马上可以看下一天
        var skipped = plans.mark(v, p.id(), 2, State.SKIPPED, Feeling.EASIER, null, ZH);
        assertThat(skipped.next()).isEqualTo(3);
        assertThat(skipped.ready()).isTrue();
        assertThat(skipped.days().get(1).feeling()).isNull();
        done(v, p, 3);
        for (int d = 4; d <= 7; d++) {
            tomorrow();
            done(v, p, d);
        }
        var end = plans.get(v, p.id(), ZH);
        assertThat(end.status()).isEqualTo("DONE");
        assertThat(end.next()).isNull();
        assertThat(end.finishOn()).isEqualTo(times.today().toString());
        assertThat(plans.list(v, ZH)).singleElement().satisfies(b -> {
            assertThat(b.done()).isEqualTo(6);
            assertThat(b.skipped()).isEqualTo(1);
        });
        // 做完以后可以再领一份新的
        db.sql("update unlock_grant set expires_at = null where user_id = :u").param("u", v.userId()).update();
        assertThat(plans.start(v, "intimacy", null, ZH).id()).isNotEqualTo(p.id());
        assertThat(plans.list(v, ZH)).hasSize(2);
        assertThat(plans.list(v, ZH).getFirst().status()).isEqualTo("ACTIVE");
    }

    @Test
    void remindersStopAfterThreeAndNeverNagOnADoneDay() {
        var v = unlocked("intimacy");
        var p = plans.start(v, "intimacy", null, ZH);
        plans.sendDue();
        assertThat(notices(v, "PLAN_DAY")).isZero();
        assertThat(err(() -> plans.remind(v, p.id(), 3, false, ZH))).isEqualTo("HOUR_INVALID");
        // 现在是正午，约 12 点的从明天开始
        plans.remind(v, p.id(), 12, true, ZH);
        plans.sendDue();
        assertThat(notices(v, "PLAN_DAY")).isZero();
        for (int i = 0; i < 5; i++) {
            tomorrow();
            plans.sendDue();
            plans.sendDue();
        }
        assertThat(notices(v, "PLAN_DAY")).isEqualTo(3);
        done(v, p, 1);
        plans.sendDue();
        assertThat(notices(v, "PLAN_DAY")).isEqualTo(3);
        tomorrow();
        plans.sendDue();
        assertThat(notices(v, "PLAN_DAY")).isEqualTo(4);
        plans.remind(v, p.id(), null, true, ZH);
        tomorrow();
        plans.sendDue();
        assertThat(notices(v, "PLAN_DAY")).isEqualTo(4);
    }

    @Test
    void aRetestDateIsAskedForOnlyAfterFinishingAndSentOnce() {
        var v = unlocked("intimacy");
        var p = plans.start(v, "intimacy", null, ZH);
        assertThat(err(() -> plans.retest(v, p.id(), 14, false, ZH))).isEqualTo("PLAN_ACTIVE");
        for (int d = 1; d <= 7; d++) plans.mark(v, p.id(), d, State.SKIPPED, null, null, ZH);
        assertThat(err(() -> plans.retest(v, p.id(), 15, false, ZH))).isEqualTo("DAYS_INVALID");
        assertThat(plans.retest(v, p.id(), 14, false, ZH).retestOn()).isEqualTo(times.today().plusDays(14).toString());
        clock.advance(Duration.ofDays(13));
        plans.sendDue();
        assertThat(notices(v, "PLAN_RETEST")).isZero();
        tomorrow();
        plans.sendDue();
        plans.sendDue();
        assertThat(notices(v, "PLAN_RETEST")).isOne();
    }

    @Test
    void crisisWordsShowHelpAndPrivacyCoversPlans() {
        var v = unlocked("intimacy");
        var p = plans.start(v, "intimacy", null, ZH);
        assertThat(api.mark(v, p.id(), 1, new PlanController.MarkRequest(State.DONE, null, "我不想活了"), ZH).crisis()).isTrue();
        assertThat(new PlanController.MarkRequest(State.DONE, null, "秘密").toString()).doesNotContain("秘密");
        assertThat(err(() -> plans.mark(v, p.id(), 1, State.DONE, null, "长".repeat(301), ZH))).isEqualTo("NOTE_TOO_LONG");
        assertThat(privacy.summary(v.userId()).counts().get("QUIZZES")).isEqualTo(2);
        privacy.clear(v.userId(), "QUIZZES");
        assertThat(plans.list(v, ZH)).isEmpty();
        assertThat(db.sql("select count(*) from growth_plan_day where plan_id = :p").param("p", p.id()).query(Long.class).single()).isZero();
        var w = unlocked("intimacy");
        var q = plans.start(w, "intimacy", null, ZH);
        plans.delete(v, q.id());
        assertThat(plans.list(w, ZH)).hasSize(1);
        plans.delete(w, q.id());
        assertThat(plans.list(w, ZH)).isEqualTo(List.of());
    }
}
