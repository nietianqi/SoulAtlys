package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.growth.StripeSignature;
import java.time.ZoneOffset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.json.JsonMapper;

/** Stripe 关于预约收款的通知。通知可能重复、乱序，所以只当作提醒，收到后去查当前状态；出错时返回错误，Stripe 会再发 */
@RestController
public class StripeEventController {

    private final PaymentSync sync;
    private final RefundService refunds;
    private final PaymentService payments;
    private final Times times;
    private final JsonMapper json;
    private final String secret;

    public StripeEventController(PaymentSync sync, RefundService refunds, PaymentService payments, Times times, JsonMapper json,
                                 @Value("${STRIPE_BOOKING_WEBHOOK_SECRET:}") String secret) {
        this.sync = sync;
        this.refunds = refunds;
        this.payments = payments;
        this.times = times;
        this.json = json;
        this.secret = secret;
    }

    @PostMapping("/api/pay/stripe/event")
    public void event(@RequestHeader("Stripe-Signature") String signature, @RequestBody String body) {
        if (!StripeSignature.valid(signature, body, secret, times.nowUtc().toEpochSecond(ZoneOffset.UTC))) {
            throw ApiException.badRequest("SIGNATURE", "签名无效");
        }
        var event = json.readTree(body);
        var object = event.path("data").path("object");
        String type = event.path("type").asString("");
        if (type.startsWith("checkout.session.")) sync.check(object.path("client_reference_id").asString(""));
        else if (type.startsWith("refund.")) refunds.recheck(object.path("metadata").path("refund_no").asString(""));
        else if (type.equals("charge.dispute.created")) payments.disputed(object.path("payment_intent").asString(""));
    }
}
