package com.soulatlys.talk;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * 开发用模拟渠道：不扣款。前端打开模拟收银页，选择成功、失败或不回调，再由 {@link DevPaymentController} 发出渠道通知。
 * 生产环境 app.mock-payments 必须为 false。
 */
@Component
@ConditionalOnProperty(name = "app.mock-payments", havingValue = "true")
public class MockPaymentChannel implements PaymentChannel {

    private static final Logger log = LoggerFactory.getLogger(MockPaymentChannel.class);

    @Override
    public String start(TalkStore.OrderRow order) {
        return "/talk/pay/sandbox?order=" + order.orderNo();
    }

    @Override
    public boolean refund(TalkStore.OrderRow order, String refundNo, int amount) {
        log.info("[模拟支付] 退款 {} 日元，订单 {}，退款单 {}", amount, order.orderNo(), refundNo);
        return true;
    }
}
