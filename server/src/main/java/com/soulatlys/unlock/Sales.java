package com.soulatlys.unlock;

import com.soulatlys.talk.PaymentChannel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

/** 单次付费现在能不能卖：要有收款渠道；正式收款时还要在 app.unlock.live 里写明允许卖哪几项 */
@Component
class Sales {

    private final ObjectProvider<PaymentChannel> channel;
    private final UnlockSettings settings;

    Sales(ObjectProvider<PaymentChannel> channel, UnlockSettings settings) {
        this.channel = channel;
        this.settings = settings;
    }

    PaymentChannel channel() {
        return channel.getIfAvailable();
    }

    boolean open(Item item) {
        var ch = channel();
        return ch != null && settings.priceOf(item) > 0 && (!ch.live() || settings.live().contains(item));
    }
}
