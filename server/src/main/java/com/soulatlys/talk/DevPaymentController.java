package com.soulatlys.talk;

import com.soulatlys.common.ApiException;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 开发用：模拟支付渠道发来的通知（成功或失败）。只在 app.mock-payments=true 时存在。
 * eventId 相同的通知只处理一次，可用来演练重复通知；amount 可改，用来演练金额不符。
 */
@RestController
@RequestMapping("/api/dev/payments")
@ConditionalOnProperty(name = "app.mock-payments", havingValue = "true")
public class DevPaymentController {

    public record NoticeRequest(PaymentService.Result result, String eventId, Integer amount) {}

    private final PaymentService payments;
    private final TalkStore store;

    public DevPaymentController(PaymentService payments, TalkStore store) {
        this.payments = payments;
        this.store = store;
    }

    @PostMapping("/{orderNo}/notify")
    public ResponseEntity<Void> notify(@PathVariable String orderNo, @RequestBody NoticeRequest req) {
        var order = store.order(orderNo).orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "找不到这个订单"));
        if (req.result() == null) throw ApiException.badRequest("RESULT_REQUIRED", "缺少支付结果");
        payments.onNotice(new PaymentService.Notice(
                req.eventId() == null ? UUID.randomUUID().toString() : req.eventId(), orderNo, req.result(),
                req.amount() == null ? order.amount() : req.amount(), "JPY"));
        return ResponseEntity.noContent().build();
    }
}
