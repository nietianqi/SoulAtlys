package com.soulatlys.unlock;

import com.soulatlys.auth.Viewer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 开发用：模拟单次付费的结果，不扣款。只在 app.mock-payments=true 时存在，amount 可改，用来演练金额不符 */
@RestController
@RequestMapping("/api/dev/unlocks")
@ConditionalOnProperty(name = "app.mock-payments", havingValue = "true")
public class DevUnlockController {

    public record Notice(String result, Integer amount) {}

    private final UnlockOrders orders;

    public DevUnlockController(UnlockOrders orders) {
        this.orders = orders;
    }

    @PostMapping("/{no}/notify")
    public void notify(Viewer viewer, @PathVariable String no, @RequestBody Notice n) {
        orders.mock(no, "SUCCEEDED".equals(n.result()), n.amount());
    }
}
