package com.soulatlys.unlock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizReport;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.tarot.SpreadService;
import com.soulatlys.unlock.Unlocks.State;
import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

/** 付费或看广告二选一：塔罗牌阵和测评深度报告，用模拟支付 */
@SpringBootTest(properties = {"app.stage=4", "OPENAI_API_KEY=test"})
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class UnlockFlowTest {

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired Unlocks unlocks;
    @Autowired UnlockOrders orders;
    @Autowired SpreadService spreads;
    @Autowired QuizService quizzes;
    @Autowired QuizReport reports;
    @Autowired ContentService content;
    @Autowired JdbcClient db;
    @Autowired MockMvc mvc;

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

    private SpreadService.View draw(Viewer v, String code) {
        return spreads.draw(v, code, "FULL", true, null, ZH);
    }

    static String err(Runnable run) {
        try {
            run.run();
        } catch (com.soulatlys.common.ApiException e) {
            return e.code();
        }
        throw new AssertionError("应当返回业务错误");
    }

    private Unlocks.Offer watch(Viewer v, Item item, String target) {
        var t = unlocks.start(v, item, target);
        clock.advance(Duration.ofSeconds(t.seconds()));
        return unlocks.finish(v, t.id(), false);
    }

    private String buy(Viewer v, Item item, String target) {
        var p = orders.pay(v, item, target, ZH);
        assertThat(p.next()).isEqualTo("/talk/pay/sandbox?order=" + p.orderNo());
        orders.mock(p.orderNo(), true, null);
        return p.orderNo();
    }

    private long answer(Viewer v, String slug) {
        int options = content.quiz(slug, ZH).orElseThrow().questions().getFirst().options().size();
        var answers = IntStream.range(0, content.quiz(slug, ZH).orElseThrow().questions().size()).mapToObj(i -> i % 4 == 3 ? 1 : options - 1).toList();
        return quizzes.submit(slug, v, answers, null, ZH).attemptId();
    }

    @Test
    void guestsSeeBothChoicesAndMustSignInToUseThem() throws Exception {
        mvc.perform(get("/api/unlocks?item=SPREAD")).andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("LOCKED")).andExpect(jsonPath("$.pay.amount").value(100))
                .andExpect(jsonPath("$.ad.seconds").value(30)).andExpect(jsonPath("$.ad.left").value(5)).andExpect(jsonPath("$.ad.provider").value("HOUSE"));
        mvc.perform(post("/api/unlocks/ad").contentType(MediaType.APPLICATION_JSON).content("{\"item\":\"SPREAD\"}")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/unlocks/pay").contentType(MediaType.APPLICATION_JSON).content("{\"item\":\"SPREAD\"}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/unlocks?item=REPORT&target=../x")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/unlocks?item=SPREAD&target=x")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/unlocks?item=REPORT&target=nothing")).andExpect(jsonPath("$.state").value("CLOSED"));
        mvc.perform(get("/api/quizzes/intimacy/report")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/unlocks")).andExpect(status().is4xxClientError());
    }

    @Test
    void anAdMustReallyTakeItsTimeAndUnlocksOneDraw() {
        var v = user();
        assertThat(err(() -> draw(v, "NOW"))).isEqualTo("UNLOCK_REQUIRED");
        var t = unlocks.start(v, Item.SPREAD, null);
        clock.advance(Duration.ofSeconds(29));
        assertThat(err(() -> unlocks.finish(v, t.id(), false))).isEqualTo("AD_TOO_SOON");
        assertThat(err(() -> unlocks.finish(user(), t.id(), false))).isEqualTo("AD_NOT_FOUND");
        clock.advance(Duration.ofSeconds(1));
        assertThat(unlocks.finish(v, t.id(), false).state()).isEqualTo(State.OPEN);
        // 重复领取不会多给
        assertThat(unlocks.finish(v, t.id(), false).left()).isEqualTo(1);
        assertThat(spreads.view(v, "NOW", ZH)).matches(s -> s.sample() && s.eligible());
        assertThat(err(() -> unlocks.start(v, Item.SPREAD, null))).isEqualTo("UNLOCK_NOT_NEEDED");
        var drawn = draw(v, "NOW");
        assertThat(drawn.sample()).isFalse();
        assertThat(draw(v, "NOW")).isEqualTo(drawn);
        // 一次只能抽一个牌阵；再解锁也只能抽别的，同一个牌阵当天不能重抽
        assertThat(unlocks.offer(v, Item.SPREAD, null).state()).isEqualTo(State.LOCKED);
        assertThat(err(() -> draw(v, "TIME"))).isEqualTo("UNLOCK_REQUIRED");
        watch(v, Item.SPREAD, null);
        assertThat(draw(v, "NOW")).isEqualTo(drawn);
        assertThat(unlocks.credits(v.userId(), Item.SPREAD)).isEqualTo(1);
        assertThat(draw(v, "TIME").sample()).isFalse();
        clock.advance(Duration.ofDays(1));
        assertThat(spreads.view(v, "NOW", ZH)).matches(s -> s.sample() && !s.eligible());
        assertThat(err(() -> draw(v, "NOW"))).isEqualTo("UNLOCK_REQUIRED");
    }

    @Test
    void severalAdsCannotRunAtOnceAndStaleOnesExpire() {
        var v = user();
        var first = unlocks.start(v, Item.SPREAD, null);
        var second = unlocks.start(v, Item.READING, null);
        clock.advance(Duration.ofSeconds(60));
        assertThat(err(() -> unlocks.finish(v, first.id(), false))).isEqualTo("AD_REPLACED");
        assertThat(unlocks.finish(v, second.id(), false).left()).isEqualTo(1);
        var late = unlocks.start(v, Item.SPREAD, null);
        clock.advance(Duration.ofMinutes(31));
        assertThat(err(() -> unlocks.finish(v, late.id(), false))).isEqualTo("AD_EXPIRED");
        assertThat(unlocks.offer(v, Item.SPREAD, null).ad().left()).isEqualTo(4);
    }

    @Test
    void adsStopAtTheDailyCapAndCreditsExpireAfterADay() {
        var v = user();
        var slugs = List.of("intimacy", "boundaries", "big-five", "attachment", "work-rhythm", "conflict-style");
        slugs.forEach(s -> answer(v, s));
        slugs.subList(0, 5).forEach(s -> assertThat(watch(v, Item.REPORT, s).via()).isEqualTo("AD"));
        assertThat(unlocks.offer(v, Item.REPORT, slugs.get(5)).ad().left()).isZero();
        assertThat(err(() -> unlocks.start(v, Item.REPORT, slugs.get(5)))).isEqualTo("AD_LIMIT");
        assertThat(reports.report("intimacy", null, v, ZH).via()).isEqualTo("AD");
        // 看广告期间也能改成付费长期看
        assertThat(unlocks.offer(v, Item.REPORT, "intimacy")).matches(o -> o.pay() != null && o.ad() == null && o.until() != null);
        clock.advance(Duration.ofHours(24));
        assertThat(err(() -> reports.report("intimacy", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        assertThat(unlocks.offer(v, Item.REPORT, slugs.get(5)).ad().left()).isEqualTo(5);
    }

    @Test
    void aPaidReportStaysOpenForLaterAttemptsOfTheSameQuiz() {
        var v = user();
        assertThat(unlocks.offer(v, Item.REPORT, "intimacy").state()).isEqualTo(State.NOT_READY);
        assertThat(err(() -> orders.pay(v, Item.REPORT, "intimacy", ZH))).isEqualTo("UNLOCK_NOT_NEEDED");
        long first = answer(v, "intimacy");
        assertThat(err(() -> reports.report("intimacy", first, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        String no = buy(v, Item.REPORT, "intimacy");
        orders.mock(no, true, null);
        assertThat(db.sql("select count(*) from unlock_grant where user_id = :u").param("u", v.userId()).query(Long.class).single()).isOne();
        clock.advance(Duration.ofDays(400));
        long second = answer(v, "intimacy");
        assertThat(reports.report("intimacy", null, v, ZH)).matches(r -> r.attemptId() == second && r.via().equals("PAID") && r.until() == null);
        assertThat(reports.report("intimacy", first, v, Lang.JA).attemptId()).isEqualTo(first);
        assertThat(err(() -> reports.report("intimacy", first, user(), ZH))).isEqualTo("ATTEMPT_NOT_FOUND");
        assertThat(err(() -> reports.report("boundaries", first, v, ZH))).isEqualTo("ATTEMPT_NOT_FOUND");
        assertThat(err(() -> orders.pay(v, Item.REPORT, "intimacy", ZH))).isEqualTo("UNLOCK_NOT_NEEDED");
        answer(v, "boundaries");
        assertThat(err(() -> reports.report("boundaries", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
    }

    @Test
    void membersNeedNoUnlockAndKeepReportsTheyOpened() {
        var v = user();
        long seen = answer(v, "big-five");
        answer(v, "attachment");
        db.sql("insert into spread_access (user_id, starts_at, ends_at) values (:u, :s, :e)").param("u", v.userId())
                .param("s", times.nowUtc()).param("e", times.nowUtc().plusDays(30)).update();
        for (var item : Item.values()) {
            var o = unlocks.offer(v, item, item == Item.REPORT ? "big-five" : null);
            assertThat(o.state()).isEqualTo(State.OPEN);
            assertThat(o.via()).isEqualTo("MEMBER");
            assertThat(o.pay()).isNull();
            assertThat(o.ad()).isNull();
        }
        assertThat(draw(v, "NOW").sample()).isFalse();
        assertThat(reports.report("big-five", seen, v, ZH).via()).isEqualTo("MEMBER");
        clock.advance(Duration.ofDays(30));
        assertThat(reports.report("big-five", seen, v, ZH).via()).isEqualTo("MEMBER");
        long later = answer(v, "big-five");
        assertThat(err(() -> reports.report("big-five", later, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        assertThat(err(() -> reports.report("attachment", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
    }

    @Test
    void unusedPurchasesCanBeRefundedWithinSevenDaysOnly() {
        var v = user();
        String unused = buy(v, Item.READING, null);
        assertThat(unlocks.offer(v, Item.READING, null).left()).isEqualTo(10);
        assertThat(orders.mine(v)).singleElement().matches(o -> o.refundable() && o.amount() == 150);
        assertThat(err(() -> orders.refund(user(), unused))).isEqualTo("ORDER_NOT_FOUND");
        assertThat(orders.refund(v, unused).refund()).isEqualTo("DONE");
        assertThat(unlocks.offer(v, Item.READING, null).state()).isEqualTo(State.LOCKED);
        assertThat(err(() -> orders.refund(v, unused))).isEqualTo("REFUND_CLOSED");

        String used = buy(v, Item.SPREAD, null);
        draw(v, "NOW");
        assertThat(err(() -> orders.refund(v, used))).isEqualTo("REFUND_CLOSED");
        answer(v, "intimacy");
        String read = buy(v, Item.REPORT, "intimacy");
        reports.report("intimacy", null, v, ZH);
        assertThat(err(() -> orders.refund(v, read))).isEqualTo("REFUND_CLOSED");
        String old = buy(v, Item.READING, null);
        clock.advance(Duration.ofDays(7).plusSeconds(1));
        assertThat(err(() -> orders.refund(v, old))).isEqualTo("REFUND_CLOSED");
    }

    @Test
    void failedAndMismatchedPaymentsGiveNothingAndFinanceSettlesThem() {
        var v = user();
        String failed = orders.pay(v, Item.SPREAD, null, ZH).orderNo();
        // 没付完时接着付同一单
        assertThat(orders.pay(v, Item.SPREAD, null, ZH).orderNo()).isEqualTo(failed);
        orders.mock(failed, false, null);
        orders.mock(failed, true, null);
        assertThat(unlocks.offer(v, Item.SPREAD, null).state()).isEqualTo(State.LOCKED);

        String wrong = orders.pay(v, Item.SPREAD, null, ZH).orderNo();
        orders.mock(wrong, true, 60);
        assertThat(unlocks.offer(v, Item.SPREAD, null).state()).isEqualTo(State.LOCKED);
        long staff = user().userId();
        assertThat(orders.desk().issues()).anyMatch(i -> i.orderNo().equals(wrong) && "MISMATCH".equals(i.issue()) && i.paidAmount() == 60);
        assertThat(err(() -> orders.decide(staff, wrong, "RESOLVED", "还没退"))).isEqualTo("STALE");
        assertThat(err(() -> orders.decide(v.userId(), wrong, "REFUND", "自己的单"))).isEqualTo("STALE");
        orders.decide(staff, wrong, "REFUND", "金额不符，原路退回");
        orders.decide(staff, wrong, "RESOLVED", "已核对");
        assertThat(orders.desk().issues()).noneMatch(i -> i.orderNo().equals(wrong));
        assertThat(orders.desk().totals()).anyMatch(t -> t.item() == Item.SPREAD && t.refunded() >= 60);

        // 没付的单子过一会儿自动关掉
        orders.pay(v, Item.SPREAD, null, ZH);
        clock.advance(Duration.ofMinutes(33));
        orders.tick();
        assertThat(db.sql("select count(*) from unlock_order where user_id = :u and status = 'WAITING'").param("u", v.userId()).query(Long.class).single()).isZero();
    }

    @Test
    void everyReportIsCompleteInEveryLanguageAndTheSampleIsShort() {
        var v = user();
        db.sql("insert into spread_access (user_id, starts_at, ends_at) values (:u, :s, :e)").param("u", v.userId())
                .param("s", times.nowUtc()).param("e", times.nowUtc().plusDays(30)).update();
        for (var q : content.quizzes(ZH)) {
            long id = answer(v, q.slug());
            for (Lang lang : Lang.values()) {
                var r = reports.report(q.slug(), id, v, lang);
                assertThat(r.parts()).hasSameSizeAs(q.behaviors());
                assertThat(r.plan()).hasSize(7).extracting(d -> d.day()).containsExactly(1, 2, 3, 4, 5, 6, 7);
                assertThat(new HashSet<>(r.plan().stream().filter(d -> d.text() != null).map(d -> d.text()).toList())).hasSize(4);
                for (var p : r.parts()) {
                    assertThat(p.step()).isNotBlank();
                    if (q.scaled()) assertThat(List.of(p.high(), p.low())).doesNotContain("");
                    else assertThat(p.up()).hasSize(p.count());
                }
                var sample = reports.sample(q.slug(), lang);
                assertThat(sample.sample()).isTrue();
                assertThat(sample.parts()).hasSize(1);
                assertThat(sample.plan()).hasSize(2);
            }
        }
    }

    @Test
    void theReportSortsAnswersUnderEachScaleByHowFarTheyPull() {
        var v = user();
        var q = content.quiz("attachment", ZH).orElseThrow();
        // 担心：全部拉到最高；距离：高低各半
        int[] n = {0};
        var answers = q.questions().stream().map(x -> {
            int want = x.behavior().equals("WORRY") ? 5 : n[0]++ % 2 == 0 ? 5 : 1;
            return IntStream.range(0, 5).filter(i -> x.options().get(i).value() == want).findFirst().orElseThrow();
        }).toList();
        quizzes.submit("attachment", v, answers, null, ZH);
        watch(v, Item.REPORT, "attachment");
        var r = reports.report("attachment", null, v, ZH);
        assertThat(r.shape()).isEqualTo("ONE");
        assertThat(r.parts().get(0)).matches(p -> p.key().equals("WORRY") && p.level().equals("HIGH") && p.up().size() == 3 && p.down().isEmpty() && !p.mixed());
        assertThat(r.parts().get(1)).matches(p -> p.level().equals("MID") && p.mixed() && p.down().size() == 3);
    }

    @Test
    void onlyFinanceCanSeeTheUnlockDesk() throws Exception {
        mvc.perform(get("/api/ops/finance/unlocks")).andExpect(status().isUnauthorized());
    }
}
