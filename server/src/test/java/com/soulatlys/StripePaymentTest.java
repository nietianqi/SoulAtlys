package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Gateway;
import com.soulatlys.talk.BookingService;
import com.soulatlys.talk.PaymentSync;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.RefundService;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import com.soulatlys.talk.StripeEventController;
import com.soulatlys.talk.TalkStore;
import java.time.Duration;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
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
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 用假的 Stripe 走一遍真实收款渠道：付款、查单、到期关页、退款重试和签名。不访问外网 */
@SpringBootTest(properties = {"app.mock-payments=false", "STRIPE_SECRET_KEY=sk_test_fake", "PUBLIC_WEB_ORIGIN=http://localhost:3100",
        "STRIPE_BOOKING_WEBHOOK_SECRET=fake-hook-secret"})
@Import({TestClock.Config.class, StripePaymentTest.Fake.class})
class StripePaymentTest {

    static class FakeStripe extends Gateway {
        final Map<String, String> orders = new ConcurrentHashMap<>();
        final Map<String, String> status = new ConcurrentHashMap<>();
        final Map<String, Map<String, String>> refunds = new ConcurrentHashMap<>();
        volatile boolean down;
        volatile int paidAmount = 2000;
        volatile int returnedAmount;
        private final JsonMapper json;

        FakeStripe(JsonMapper json) {
            super(json);
            this.json = json;
        }

        @Override
        public JsonNode stripe(String key, String path, Map<String, String> f, String idempotency) {
            // 渠道不能在数据库事务里调用
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            if (down) throw unavailable();
            if (path.equals("checkout/sessions")) {
                // 真实编号只有字母、数字和下划线
                String id = "cs_test_" + UUID.randomUUID().toString().replace("-", "");
                orders.put(id, f.get("client_reference_id"));
                status.put(id, "open");
                assertThat(f).containsEntry("line_items[0][price_data][unit_amount]", "2000").containsEntry("line_items[0][price_data][currency]", "jpy");
                return session(id);
            }
            if (path.startsWith("checkout/sessions/")) {
                String id = path.split("/")[2];
                if (path.endsWith("/expire")) status.computeIfPresent(id, (k, v) -> v.equals("open") ? "expired" : v);
                return session(id);
            }
            if (path.equals("refunds")) {
                String id = "re_" + f.get("metadata[refund_no]");
                refunds.put(id, f);
                return json.valueToTree(Map.of("id", id, "status", "succeeded", "metadata", Map.of("refund_no", f.get("metadata[refund_no]"))));
            }
            if (path.startsWith("refunds?")) {
                if (returnedAmount > 0) return json.valueToTree(Map.of("has_more", false, "data", List.of(Map.of(
                        "amount",returnedAmount,"currency","jpy","status","succeeded","payment_intent",
                        path.substring(path.indexOf("payment_intent=")+"payment_intent=".length())))));
                return json.valueToTree(Map.of("data", refunds.entrySet().stream().map(e -> Map.of("id", e.getKey(), "status", "succeeded",
                        "metadata", Map.of("refund_no", e.getValue().get("metadata[refund_no]")))).toList()));
            }
            throw new AssertionError(path);
        }

        private JsonNode session(String id) {
            boolean paid = status.get(id).equals("complete");
            return json.valueToTree(Map.of("id", id, "url", "https://checkout.stripe.com/" + id, "client_reference_id", orders.get(id), "status", status.get(id),
                    "payment_status", paid ? "paid" : "unpaid", "amount_total", paidAmount, "currency", "jpy", "payment_intent", "pi_" + id));
        }
    }

    @TestConfiguration
    static class Fake {
        @Bean
        @Primary
        FakeStripe fakeStripe(JsonMapper json) {
            return new FakeStripe(json);
        }
    }

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired ProviderService providers;
    @Autowired BookingService bookings;
    @Autowired PaymentSync sync;
    @Autowired com.soulatlys.talk.TalkController controller;

    @Test
    void onlyOwnerCanResumeCheckoutAndRefreshPaidBooking() {
        var v = user();
        String code = lock(v);
        String order = pay(v, code);
        assertThat(ServicesFlowTest.err(() -> controller.check(user(),code))).isEqualTo("BOOKING_NOT_FOUND");
        assertThat(controller.check(v,code).next()).startsWith("https://checkout.stripe.com/");
        assertThat(ServicesFlowTest.err(() -> pay(v,code))).isEqualTo("PAYMENT_PENDING");
        paid(order);
        var result = controller.check(v,code);
        assertThat(result.booking().status()).isEqualTo("BOOKED");
        assertThat(result.next()).isNull();
        assertThat(controller.check(v,code).next()).isNull();
    }
    @Autowired RefundService refunds;
    @Autowired StripeEventController events;
    @Autowired TalkStore store;
    @Autowired FakeStripe stripe;
    @Autowired org.springframework.jdbc.core.simple.JdbcClient db;

    @BeforeEach
    void freeze() {
        clock.freeze();
        stripe.down = false;
    }

    @AfterEach
    void reset() {
        stripe.paidAmount = 2000;
        stripe.returnedAmount = 0;
        clock.reset();
    }

    private Viewer user() {
        return new Viewer(users.save(new AppUser("s" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "test", "zh-Hans", times.nowUtc())).getId(), null);
    }

    private String lock(Viewer v) {
        var today = times.today();
        long p = providers.create(new NewProvider(user().userId(), Kind.LISTENER, "测试倾听师", List.of("zh-Hans"), List.of(Mode.TEXT), List.of("LOVE"),
                Map.of("zh-Hans", "简介"), Map.of(), null, null, null, null, today.minusMonths(1), today.plusMonths(1), false));
        providers.publish(p, List.of(times.nowUtc().truncatedTo(ChronoUnit.HOURS).plusDays(3)));
        long slot = db.sql("select id from service_slot where provider_id = :p").param("p", p).query(Long.class).single();
        return bookings.lock(v, new BookingService.LockRequest(slot, "zh-Hans", "TEXT", "LOVE", "DIRECT")).code();
    }

    private String pay(Viewer v, String code) {
        var res = bookings.pay(v, code, "CARD", Lang.JA);
        assertThat(res.next()).startsWith("https://checkout.stripe.com/");
        return res.orderNo();
    }

    private void paid(String orderNo) {
        stripe.status.put(store.order(orderNo).orElseThrow().channelRef(), "complete");
    }

    private void awaitRefund(String orderNo, int amount) throws InterruptedException {
        for (int i = 0; i < 100 && store.order(orderNo).orElseThrow().refunded() != amount; i++) Thread.sleep(50);
        assertThat(store.order(orderNo).orElseThrow().refunded()).isEqualTo(amount);
    }

    @Test
    void correctedAmountCanBeReconciledWithoutDuplicateBooking() {
        var buyer = user();
        String code = lock(buyer), order = pay(buyer,code);
        paid(order);
        stripe.paidAmount = 1999;
        sync.check(order);
        assertThat(store.order(order).orElseThrow().escalated()).isTrue();
        assertThat(bookings.get(buyer,code).status()).isEqualTo("CONFIRMING");
        stripe.paidAmount = 2000;
        sync.reconcile(order);
        sync.check(order);
        assertThat(bookings.get(buyer,code).status()).isEqualTo("BOOKED");
        assertThat(store.order(order).orElseThrow().refunded()).isZero();
    }

    @Test
    void mismatchedChargeNeedsConfirmedFullReturnBeforeClosing() {
        var buyer = user();
        String code = lock(buyer), order = pay(buyer,code);
        paid(order);
        stripe.paidAmount = 1999;
        sync.check(order);
        stripe.returnedAmount = 1998;
        sync.reconcile(order);
        assertThat(store.order(order).orElseThrow().status()).isEqualTo("CONFIRMING");
        stripe.returnedAmount = 1999;
        sync.reconcile(order);
        assertThat(store.order(order).orElseThrow().status()).isEqualTo("FAILED");
        assertThat(bookings.get(buyer,code).status()).isEqualTo("LOCKED");
        assertThat(store.refundsOfOrder(store.order(order).orElseThrow().id())).isEmpty();
    }

    @Test
    void paymentIsConfirmedByAskingStripeAndCancellingRefundsOnce() throws Exception {
        var a = user();
        String code = lock(a), order = pay(a, code);
        sync.check(order);
        assertThat(bookings.get(a, code).status()).isEqualTo("CONFIRMING");
        paid(order);
        String body = "{\"type\":\"checkout.session.completed\",\"data\":{\"object\":{\"client_reference_id\":\"" + order + "\"}}}";
        assertThat(ServicesFlowTest.err(() -> events.event("t=1,v1=00", body))).isEqualTo("SIGNATURE");
        assertThat(bookings.get(a, code).status()).isEqualTo("CONFIRMING");
        events.event(sign(body), body);
        events.event(sign(body), body);
        assertThat(bookings.get(a, code).status()).isEqualTo("BOOKED");
        assertThat(store.order(order).orElseThrow().channelPay()).startsWith("pi_cs_test_");

        assertThat(bookings.cancel(a, code).status()).isEqualTo("CANCELLED");
        awaitRefund(order, 2000);
        clock.advance(Duration.ofMinutes(6));
        refunds.retryDue();
        assertThat(store.order(order).orElseThrow().refunded()).isEqualTo(2000);
        assertThat(store.refundsOfOrder(store.order(order).orElseThrow().id())).hasSize(1);
    }

    @Test
    void refundWaitsWhenStripeIsDownAndIsRetriedLater() throws Exception {
        var a = user();
        String code = lock(a), order = pay(a, code);
        paid(order);
        sync.check(order);
        long id = store.order(order).orElseThrow().id();
        stripe.down = true;
        bookings.cancel(a, code);
        for (int i = 0; i < 100 && store.refundsOfOrder(id).getFirst().tries() == 0; i++) Thread.sleep(50);
        assertThat(store.refundsOfOrder(id).getFirst().status()).isEqualTo("PENDING");
        assertThat(store.order(order).orElseThrow().refunded()).isZero();
        stripe.down = false;
        clock.advance(Duration.ofMinutes(6));
        refunds.retryDue();
        assertThat(store.refundsOfOrder(id).getFirst().status()).isEqualTo("SUCCEEDED");
        assertThat(store.order(order).orElseThrow().refunded()).isEqualTo(2000);
    }

    @Test
    void pageIsClosedBeforeTheLockEndsAndAFailedStartCanBeRetried() {
        var a = user();
        String code = lock(a);
        stripe.down = true;
        assertThat(ServicesFlowTest.err(() -> bookings.pay(a, code, "CARD", Lang.JA))).isEqualTo("PAY_PAGE_FAILED");
        assertThat(bookings.get(a, code).status()).isEqualTo("LOCKED");
        stripe.down = false;
        String order = pay(a, code);
        clock.advance(Duration.ofMinutes(5));
        sync.tick();
        assertThat(bookings.get(a, code).status()).isEqualTo("CONFIRMING");
        // 保留到期前 1 分钟关掉收款页；没付的打回可付状态，已付的赶在到期前确认
        clock.advance(Duration.ofMinutes(4));
        sync.tick();
        assertThat(store.order(order).orElseThrow().status()).isEqualTo("FAILED");
        assertThat(bookings.get(a, code).status()).isEqualTo("LOCKED");

        var b = user();
        String other = lock(b), done = pay(b, other);
        paid(done);
        clock.advance(Duration.ofMinutes(9));
        sync.tick();
        assertThat(bookings.get(b, other).status()).isEqualTo("BOOKED");
    }

    private String sign(String body) throws Exception {
        long t = times.nowUtc().toEpochSecond(ZoneOffset.UTC);
        var mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("fake-hook-secret".getBytes(), "HmacSHA256"));
        return "t=" + t + ",v1=" + HexFormat.of().formatHex(mac.doFinal((t + "." + body).getBytes()));
    }
}
