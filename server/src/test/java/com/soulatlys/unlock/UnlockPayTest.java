package com.soulatlys.unlock;

import static com.soulatlys.unlock.UnlockFlowTest.err;
import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Gateway;
import com.soulatlys.privacy.PrivacyService;
import com.soulatlys.quiz.QuizReport;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.talk.StripeEventController;
import com.soulatlys.unlock.Unlocks.State;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 用假的 Stripe 走单次付费：到账、重复付款、金额不符、退款失败、争议、注销。不访问外网；谷歌广告位用假的编号 */
@SpringBootTest(properties = {"app.stage=4", "app.mock-payments=false", "STRIPE_SECRET_KEY=sk_test_fake", "PUBLIC_WEB_ORIGIN=http://localhost:3100",
        "STRIPE_BOOKING_WEBHOOK_SECRET=fake-hook-secret", "app.unlock.ad-unit=/123/unlock", "app.unlock.price.report=500"})
@Import({TestClock.Config.class, UnlockPayTest.Fake.class})
class UnlockPayTest {

    static class FakeStripe extends Gateway {
        final Map<String, Map<String, String>> pages = new ConcurrentHashMap<>();
        final Map<String, String> status = new ConcurrentHashMap<>();
        final Map<String, Map<String, String>> refunds = new ConcurrentHashMap<>();
        volatile boolean down;
        volatile Integer paidAmount;
        volatile String refundStatus = "succeeded";
        private final JsonMapper json;

        FakeStripe(JsonMapper json) {
            super(json);
            this.json = json;
        }

        @Override
        public JsonNode stripe(String key, String path, Map<String, String> f, String idempotency) {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            if (down) throw unavailable();
            if (path.equals("checkout/sessions")) {
                String id = "cs_test_" + UUID.randomUUID().toString().replace("-", "");
                pages.put(id, f);
                status.put(id, "open");
                return session(id);
            }
            if (path.startsWith("checkout/sessions/")) {
                String id = path.split("/")[2];
                if (path.endsWith("/expire")) status.computeIfPresent(id, (k, v) -> v.equals("open") ? "expired" : v);
                return session(id);
            }
            if (path.equals("refunds")) {
                String id = "re_" + UUID.randomUUID().toString().replace("-", "");
                refunds.put(id, f);
                return refund(id);
            }
            if (path.startsWith("refunds/")) return refund(path.substring("refunds/".length()));
            if (path.startsWith("refunds?")) {
                return json.valueToTree(Map.of("has_more", false, "data", refunds.keySet().stream().map(this::refund).toList()));
            }
            throw new AssertionError(path);
        }

        private JsonNode refund(String id) {
            var f = refunds.get(id);
            return json.valueToTree(Map.of("id", id, "status", refundStatus,
                    "metadata", Map.of("refund_no", f.get("metadata[refund_no]"), "generation", f.get("metadata[generation]"))));
        }

        private JsonNode session(String id) {
            var f = pages.get(id);
            boolean paid = status.get(id).equals("complete");
            int amount = paidAmount != null ? paidAmount : Integer.parseInt(f.get("line_items[0][price_data][unit_amount]"));
            return json.valueToTree(Map.of("id", id, "url", "https://checkout.stripe.com/" + id, "client_reference_id", f.get("client_reference_id"),
                    "status", status.get(id), "payment_status", paid ? "paid" : "unpaid", "amount_total", amount, "currency", "jpy", "payment_intent", "pi_" + id));
        }

        String page(String order) {
            return pages.entrySet().stream().filter(e -> order.equals(e.getValue().get("client_reference_id"))).findFirst().orElseThrow().getKey();
        }

        void pay(String order) {
            status.put(page(order), "complete");
        }
    }

    @TestConfiguration
    static class Fake {
        @Bean
        @Primary
        FakeStripe unlockStripe(JsonMapper json) {
            return new FakeStripe(json);
        }
    }

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired Unlocks unlocks;
    @Autowired UnlockOrders orders;
    @Autowired QuizService quizzes;
    @Autowired QuizReport reports;
    @Autowired ContentService content;
    @Autowired PrivacyService privacy;
    @Autowired StripeEventController events;
    @Autowired FakeStripe stripe;
    @Autowired JdbcClient db;
    @Autowired com.soulatlys.growth.Membership membership;
    @Autowired org.springframework.transaction.support.TransactionTemplate tx;

    private static final Lang ZH = Lang.ZH_HANS;

    @BeforeEach
    void freeze() {
        clock.freezeAtNoon();
    }

    @AfterEach
    void reset() {
        stripe.down = false;
        stripe.paidAmount = null;
        stripe.refundStatus = "succeeded";
        clock.reset();
    }

    private Viewer user() {
        var v = new Viewer(users.save(new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc())).getId(), null);
        quizzes.submit("intimacy", v, content.quiz("intimacy", ZH).orElseThrow().questions().stream().map(q -> 0).toList(), null, ZH);
        return v;
    }

    private String pay(Viewer v) {
        return orders.pay(v, Item.REPORT, "intimacy", Lang.JA).orderNo();
    }

    private String status(String no) {
        return db.sql("select concat(status, ' ', coalesce(refund_state, '-'), ' ', coalesce(issue, '-')) from unlock_order where order_no = :n")
                .param("n", no).query(String.class).single();
    }

    private void notice(String type, String object) throws Exception {
        String body = "{\"type\":\"" + type + "\",\"data\":{\"object\":" + object + "}}";
        long t = times.nowUtc().toEpochSecond(ZoneOffset.UTC);
        var mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("fake-hook-secret".getBytes(), "HmacSHA256"));
        events.event("t=" + t + ",v1=" + HexFormat.of().formatHex(mac.doFinal((t + "." + body).getBytes())), body);
    }

    @Test
    void thePageNamesNoQuizAndANoticeUnlocksOnce() throws Exception {
        var v = user();
        var p = orders.pay(v, Item.REPORT, "intimacy", Lang.JA);
        assertThat(p.next()).startsWith("https://checkout.stripe.com/");
        var f = stripe.pages.get(stripe.page(p.orderNo()));
        assertThat(f).containsEntry("line_items[0][price_data][unit_amount]", "500")
                .containsEntry("success_url", "http://localhost:3100/ja/unlock?order=" + p.orderNo())
                .containsEntry("cancel_url", "http://localhost:3100/ja/unlock?order=" + p.orderNo() + "&back=1");
        assertThat(f.toString()).doesNotContain("intimacy", "@test.example");
        // 没付完时回到同一个收款页
        assertThat(orders.pay(v, Item.REPORT, "intimacy", ZH)).isEqualTo(p);
        assertThat(orders.check(v, p.orderNo()).status()).isEqualTo("WAITING");
        assertThat(err(() -> orders.check(user(), p.orderNo()))).isEqualTo("ORDER_NOT_FOUND");
        stripe.pay(p.orderNo());
        for (int i = 0; i < 2; i++) notice("checkout.session.completed", "{\"client_reference_id\":\"" + p.orderNo() + "\"}");
        assertThat(status(p.orderNo())).isEqualTo("PAID - -");
        assertThat(db.sql("select count(*) from unlock_grant where user_id = :u").param("u", v.userId()).query(Long.class).single()).isOne();
        assertThat(reports.report("intimacy", null, v, ZH).via()).isEqualTo("PAID");
    }

    @Test
    void payingTwiceForTheSameReportIsReturned() {
        var v = user();
        String one = pay(v);
        // 第一单的收款页还开着，本地却已当作关闭：两单都付了
        orders.close(one);
        String two = pay(v);
        stripe.pay(two);
        orders.check(v, two);
        db.sql("update unlock_order set status = 'WAITING' where order_no = :n").param("n", one).update();
        stripe.pay(one);
        assertThat(orders.check(v, one).refund()).isEqualTo("DONE");
        assertThat(stripe.refunds.values()).filteredOn(f -> f.get("payment_intent").equals("pi_" + stripe.page(one))).singleElement()
                .satisfies(f -> assertThat(f).containsEntry("amount", "500"));
        assertThat(reports.report("intimacy", null, v, ZH).via()).isEqualTo("PAID");
    }

    @Test
    void mismatchedMoneyWaitsForFinance() {
        var v = user();
        String no = pay(v);
        stripe.pay(no);
        stripe.paidAmount = 499;
        assertThat(orders.check(v, no).status()).isEqualTo("REVIEW");
        assertThat(err(() -> reports.report("intimacy", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        orders.decide(user().userId(), no, "REFUND", "金额不符");
        assertThat(status(no)).isEqualTo("REVIEW DONE MISMATCH");
        assertThat(stripe.refunds.values()).anyMatch(f -> f.get("payment_intent").equals("pi_" + stripe.page(no)) && f.get("amount").equals("499"));
    }

    @Test
    void aFailedRefundGoesToFinanceAndCanBeRetried() {
        var v = user();
        String no = pay(v);
        stripe.pay(no);
        orders.check(v, no);
        stripe.down = true;
        assertThat(orders.refund(v, no).refund()).isEqualTo("PENDING");
        assertThat(err(() -> reports.report("intimacy", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        assertThat(privacy.preview(v.userId()).openItems()).anyMatch(i -> i.type().equals("REFUND"));
        stripe.down = false;
        stripe.refundStatus = "failed";
        clock.advance(Duration.ofMinutes(6));
        orders.tick();
        assertThat(status(no)).isEqualTo("PAID FAILED REFUND");
        long staff = user().userId();
        assertThat(err(() -> orders.decide(staff, no, "RESOLVED", "还没退完"))).isEqualTo("STALE");
        stripe.refundStatus = "succeeded";
        // 换一轮重新提交，不会把上一轮失败的当成结果
        stripe.refunds.clear();
        orders.decide(staff, no, "RETRY", "卡已恢复");
        assertThat(status(no)).isEqualTo("PAID DONE REFUND");
        orders.decide(staff, no, "RESOLVED", "已核对");
        assertThat(status(no)).isEqualTo("PAID DONE -");
        assertThat(stripe.refunds).hasSize(1);
    }

    @Test
    void aDisputeTakesTheReportBackAndTellsFinance() throws Exception {
        var v = user();
        String no = pay(v);
        stripe.pay(no);
        orders.check(v, no);
        notice("charge.dispute.created", "{\"payment_intent\":\"pi_" + stripe.page(no) + "\"}");
        assertThat(status(no)).isEqualTo("PAID - DISPUTE");
        assertThat(err(() -> reports.report("intimacy", null, v, ZH))).isEqualTo("UNLOCK_REQUIRED");
        assertThat(err(() -> orders.refund(v, no))).isEqualTo("REFUND_CLOSED");
        assertThat(err(() -> orders.decide(user().userId(), no, "REFUND", "争议中不能再退"))).isEqualTo("STALE");
    }

    @Test
    void unpaidPagesAreShutAndAFailedStartLeavesNothingOpen() {
        var v = user();
        stripe.down = true;
        assertThat(err(() -> pay(v))).isEqualTo("PAY_PAGE_FAILED");
        stripe.down = false;
        String no = pay(v);
        clock.advance(Duration.ofMinutes(33));
        orders.tick();
        assertThat(status(no)).isEqualTo("CLOSED - -");
        assertThat(stripe.status.get(stripe.page(no))).isEqualTo("expired");
        // 到期前最后一刻付的，关页时查到就照常发放
        String late = pay(v);
        stripe.pay(late);
        clock.advance(Duration.ofMinutes(33));
        orders.tick();
        assertThat(status(late)).isEqualTo("PAID - -");
    }

    @Test
    void closingTheAccountShutsThePageAndLatePaymentsAreReturned() {
        var v = user();
        String no = pay(v);
        orders.release(v.userId());
        assertThat(stripe.status.get(stripe.page(no))).isEqualTo("expired");
        String late = pay(v);
        db.sql("update app_user set status = 'CLOSED' where id = :u").param("u", v.userId()).update();
        stripe.pay(late);
        orders.changed(late);
        assertThat(status(late)).isEqualTo("PAID DONE -");
        assertThat(db.sql("select count(*) from unlock_grant where user_id = :u").param("u", v.userId()).query(Long.class).single()).isZero();
    }

    @Test
    void googleAdsNeedOnlyAShortWaitButAHouseAdNeedsItsFullTime() {
        var v = user();
        var t = unlocks.start(v, Item.REPORT, "intimacy");
        assertThat(t).matches(x -> x.provider().equals("GOOGLE") && x.unit().equals("/123/unlock") && x.seconds() == 30);
        assertThat(err(() -> unlocks.finish(v, t.id(), false))).isEqualTo("AD_TOO_SOON");
        clock.advance(Duration.ofSeconds(10));
        assertThat(err(() -> unlocks.finish(v, t.id(), true))).isEqualTo("AD_TOO_SOON");
        assertThat(unlocks.finish(v, t.id(), false).state()).isEqualTo(State.OPEN);
    }

    @Test
    void aiReadingIsNotSoldWithoutAModelAndBadSettingsStopTheServer() {
        assertThat(unlocks.offer(user(), Item.READING, null).state()).isEqualTo(State.CLOSED);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> new UnlockSettings(Map.of(Item.SPREAD, 10), Map.of(), "", 5, null)).hasMessageContaining("SPREAD");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> new UnlockSettings(Map.of(), Map.of(Item.REPORT, 3), "", 5, null)).hasMessageContaining("REPORT");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> new UnlockSettings(Map.of(), Map.of(), "ca-pub-123", 5, null)).hasMessageContaining("ad-unit");
        for (String bad : List.of("ca-pub-1234567890123456", "pub-1234567890123456/1234567890", "ca-pub-1234567890123456/unlock", "1234567890")) {
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> new UnlockSettings(null, null, bad, 5, null)).hasMessageContaining("ad-unit");
        }
        assertThat(new UnlockSettings(null, null, "", 5, null)).matches(s -> s.priceOf(Item.REPORT) == 300 && s.provider().equals("HOUSE"));
        assertThat(new UnlockSettings(null, null, "/123/unlock", 5, null).provider()).isEqualTo("GOOGLE");
    }

    @Test
    void anAdSenseUnitIsHandedToThePageAndCountedSeparately() {
        var v = user();
        var app = new com.soulatlys.config.AppConfig.AppProperties(false, true, 30, 4, false, false);
        var adsense = Kit.unlocks(db, times, app, membership, quizzes, "ca-pub-1234567890123456/0987654321");
        var t = tx.execute(s -> adsense.start(v, Item.REPORT, "intimacy"));
        assertThat(t).matches(x -> x.provider().equals("ADSENSE") && x.unit().equals("ca-pub-1234567890123456/0987654321") && x.seconds() == 30);
        clock.advance(Duration.ofSeconds(4));
        assertThat(err(() -> tx.execute(s -> adsense.finish(v, t.id(), false)))).isEqualTo("AD_TOO_SOON");
        clock.advance(Duration.ofSeconds(1));
        assertThat(tx.execute(s -> adsense.finish(v, t.id(), false)).via()).isEqualTo("AD");
        assertThat(orders.desk().views()).anyMatch(x -> x.provider().equals("ADSENSE") && x.done() >= 1);
    }

    @Test
    void aLiveKeySellsOnlyWhatIsListed() {
        class Live implements com.soulatlys.talk.PaymentChannel {
            @Override public String name() { return "STRIPE"; }
            @Override public boolean live() { return true; }
            @Override public Started start(Sale sale) { throw new AssertionError(); }
            @Override public Look look(com.soulatlys.talk.TalkStore.OrderRow o) { throw new AssertionError(); }
            @Override public Look close(com.soulatlys.talk.TalkStore.OrderRow o) { throw new AssertionError(); }
            @Override public RefundLook refund(com.soulatlys.talk.TalkStore.OrderRow o, com.soulatlys.talk.TalkStore.RefundRow r) { throw new AssertionError(); }
        }
        var beans = new org.springframework.beans.factory.support.StaticListableBeanFactory(Map.of("channel", new Live()));
        var channel = beans.getBeanProvider(com.soulatlys.talk.PaymentChannel.class);
        var none = new Sales(channel, new UnlockSettings(null, null, "", 5, null));
        var one = new Sales(channel, new UnlockSettings(null, null, "", 5, java.util.Set.of(Item.REPORT)));
        for (var item : Item.values()) {
            assertThat(none.open(item)).isFalse();
            assertThat(one.open(item)).isEqualTo(item == Item.REPORT);
        }
    }
}
