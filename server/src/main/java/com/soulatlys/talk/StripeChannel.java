package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Gateway;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.context.annotation.Conditional;
import org.springframework.core.env.Environment;
import org.springframework.core.type.AnnotatedTypeMetadata;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * 用 Stripe 的收款页（Checkout）收预约的钱。卡号只在 Stripe 的页面填写，不经过我们的服务器。
 * 收款页只收信用卡和设备自带的 Apple Pay、Google Pay，不收便利店、转账这类过几天才到账的方式：时段只保留 10 分钟。
 */
@Component
@Conditional(StripeChannel.Ready.class)
public class StripeChannel implements PaymentChannel {

    private static final Logger log = LoggerFactory.getLogger(StripeChannel.class);

    /** Stripe 规定收款页至少开 30 分钟，多留 1 分钟避免时钟误差。时段保留到期时我们会主动关掉它 */
    private static final Duration PAGE_LIFE = Duration.ofMinutes(31);

    private final Gateway gateway;
    private final String key;
    private final String origin;

    @Value("${BOOKING_LIVE_APPROVED:false}")
    private boolean approved;

    @Override
    public boolean salesEnabled() {
        return test(key) || approved;
    }

    @Override
    public boolean live() {
        return !test(key);
    }

    public StripeChannel(Gateway gateway, @Value("${STRIPE_SECRET_KEY}") String key, @Value("${PUBLIC_WEB_ORIGIN}") String origin) {
        this.gateway = gateway;
        this.key = key;
        this.origin = origin;
        log.info("收款已接 Stripe（{}）", test(key) ? "测试模式，不会真的扣款" : "正式模式，会真的扣款");
    }

    static boolean test(String key) {
        return key.startsWith("sk_test_") || key.startsWith("rk_test_");
    }

    /** 还缺哪些设置。测试密钥可以用本机地址，也可以不配通知密钥（靠查单确认） */
    static List<String> missing(Environment env) {
        String key = env.getProperty("STRIPE_SECRET_KEY", ""), origin = env.getProperty("PUBLIC_WEB_ORIGIN", "");
        List<String> missing = new ArrayList<>();
        if (key.isBlank()) missing.add("STRIPE_SECRET_KEY");
        boolean local = test(key) && origin.matches("http://localhost(:[0-9]+)?");
        if (!local && !origin.matches("https://[a-zA-Z0-9.-]+(:[0-9]+)?")) missing.add("PUBLIC_WEB_ORIGIN");
        if (!test(key) && env.getProperty("STRIPE_BOOKING_WEBHOOK_SECRET", "").isBlank()) missing.add("STRIPE_BOOKING_WEBHOOK_SECRET");
        return missing;
    }

    static class Ready implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            var env = context.getEnvironment();
            return !env.getProperty("app.mock-payments", Boolean.class, false) && missing(env).isEmpty();
        }
    }

    @Override
    public String name() {
        return test(key) ? "STRIPE_T" : "STRIPE";
    }

    @Override
    public Started start(Sale s) {
        if (s.booking() && !salesEnabled()) throw startFailed();
        String page = origin + s.page();
        Map<String, String> f = new LinkedHashMap<>();
        f.put("mode", "payment");
        f.put("client_reference_id", s.orderNo());
        f.put("payment_method_types[0]", "card");
        f.put("line_items[0][quantity]", "1");
        f.put("line_items[0][price_data][currency]", "jpy");
        // 日元没有小数，1 就是 1 日元
        f.put("line_items[0][price_data][unit_amount]", String.valueOf(s.amount()));
        f.put("line_items[0][price_data][product_data][name]", s.title());
        f.put("payment_intent_data[metadata][order_no]", s.orderNo());
        f.put("locale", s.lang() == Lang.ZH_HANS ? "zh" : s.lang().tag());
        f.put("expires_at", String.valueOf(s.now().plus(PAGE_LIFE).toEpochSecond(ZoneOffset.UTC)));
        f.put("success_url", page);
        f.put("cancel_url", page + (page.contains("?") ? "&" : "?") + "back=1");
        var res = gateway.stripe(key, "checkout/sessions", f, "order-" + s.orderNo());
        String id = res.path("id").asString(""), url = res.path("url").asString("");
        if (!id.startsWith("cs_") || !url.startsWith("https://")) throw Gateway.unavailable();
        return new Started(id, url);
    }

    /** 用户在收款页和收据上看到的名称：写清买的是什么，不写和谁谈、谈什么 */
    static String title(String mode, int minutes, Lang lang) {
        boolean text = "TEXT".equals(mode), voice = "VOICE".equals(mode);
        return switch (lang) {
            case ZH_HANS -> "SoulAtlys " + (text ? "文字会谈 " : voice ? "语音会谈 " : "视频会谈 ") + minutes + " 分钟";
            case JA -> "SoulAtlys " + (text ? "テキスト" : voice ? "音声" : "ビデオ") + "セッション " + minutes + "分";
            case KO -> "SoulAtlys " + (text ? "텍스트" : voice ? "음성" : "영상") + " 세션 " + minutes + "분";
            case EN -> "SoulAtlys " + (text ? "text" : voice ? "voice" : "video") + " session, " + minutes + " minutes";
        };
    }

    @Override
    public Look look(TalkStore.OrderRow order) {
        return read(order, gateway.stripe(key, "checkout/sessions/" + ref(order), null, null));
    }

    private static Look read(TalkStore.OrderRow order, JsonNode s) {
        if (!order.orderNo().equals(s.path("client_reference_id").asString(""))) throw Gateway.unavailable();
        String status = s.path("status").asString("");
        if ("paid".equals(s.path("payment_status").asString(""))) {
            return new Look(State.PAID, null, s.path("amount_total").asInt(-1), s.path("currency").asString("").toUpperCase(java.util.Locale.ROOT),
                    s.path("payment_intent").asString(null));
        }
        return switch (status) {
            case "open" -> new Look(State.OPEN, s.path("url").asString(null), 0, null, null);
            case "expired" -> Look.of(State.CLOSED);
            default -> Look.of(State.PROCESSING);
        };
    }

    @Override
    public boolean fullyRefunded(Look paid) {
        if (paid.state() != State.PAID || paid.amount() <= 0 || paid.payRef() == null
                || !paid.payRef().matches("pi_[a-zA-Z0-9_]+")) return false;
        var response = gateway.stripe(key, "refunds?limit=100&payment_intent=" + paid.payRef(), null, null);
        if (!response.path("data").isArray() || response.path("has_more").asBoolean(true)) return false;
        long sum = 0;
        for (var r : response.path("data")) {
            if (!"succeeded".equals(r.path("status").asString(""))) continue;
            int amount = r.path("amount").asInt(-1);
            if (amount <= 0 || !paid.payRef().equals(r.path("payment_intent").asString(""))
                    || !paid.currency().equalsIgnoreCase(r.path("currency").asString(""))) return false;
            sum += amount;
        }
        return sum == paid.amount();
    }

    @Override
    public Look close(TalkStore.OrderRow order) {
        try {
            return read(order, gateway.stripe(key, "checkout/sessions/" + ref(order) + "/expire", Map.of(), null));
        } catch (Gateway.Rejected e) {
            // 刚付完或已经过期的收款页不能再关，看它现在是什么状态
            return look(order);
        }
    }

    private static String ref(TalkStore.OrderRow order) {
        if (order.channelRef() == null) throw new IllegalStateException("订单 " + order.orderNo() + " 没有收款页编号");
        return order.channelRef();
    }

    @Override
    public RefundLook refund(TalkStore.OrderRow order, TalkStore.RefundRow r) {
        if (order.channelPay() == null) return new RefundLook(RefundState.FAILED, null);
        try {
            if (r.channelRef() != null) return read(gateway.stripe(key, "refunds/" + r.channelRef(), null, null));
            if (r.tries() > 1) {
                // 上一次可能已经退成，只是没收到回音。Stripe 的防重复编号只保留一天，所以先找一遍
                var response = gateway.stripe(key, "refunds?limit=100&payment_intent=" + order.channelPay(), null, null);
                var list = response.path("data");
                if (!list.isArray()) throw Gateway.unavailable();
                for (var x : list) if (r.refundNo().equals(x.path("metadata").path("refund_no").asString(""))
                        && r.generation() == x.path("metadata").path("generation").asInt(0)) return read(x);
                if (response.path("has_more").asBoolean(false)) throw Gateway.unavailable();
            }
            return read(gateway.stripe(key, "refunds", Map.of("payment_intent", order.channelPay(), "amount", String.valueOf(r.amount()),
                    "metadata[refund_no]", r.refundNo(), "metadata[generation]", String.valueOf(r.generation())),
                    "refund-" + r.refundNo() + "-g" + r.generation()));
        } catch (Gateway.Rejected e) {
            // 查询被拒绝不能证明退款失败，不能据此允许线下重复退款。
            if (r.channelRef() != null || r.tries() > 1) throw e;
            return new RefundLook(RefundState.FAILED, null);
        }
    }

    private static RefundLook read(JsonNode r) {
        String id = r.path("id").asString(null);
        if (id == null) throw Gateway.unavailable();
        return new RefundLook(switch (r.path("status").asString("")) {
            case "succeeded" -> RefundState.SUCCEEDED;
            case "failed", "canceled" -> RefundState.FAILED;
            default -> RefundState.PENDING;
        }, id);
    }

    public static ApiException startFailed() {
        return new ApiException(org.springframework.http.HttpStatus.BAD_GATEWAY, "PAY_PAGE_FAILED", "付款页面暂时打不开，没有扣款，请再试一次");
    }
}
