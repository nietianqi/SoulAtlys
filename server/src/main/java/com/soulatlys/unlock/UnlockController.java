package com.soulatlys.unlock;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/unlocks")
public class UnlockController {

    public record Wanted(Item item, String target) {}

    /** house 表示谷歌没有合适的广告，改放了站内广告 */
    public record Done(Boolean house) {}

    private final Unlocks unlocks;
    private final UnlockOrders orders;

    public UnlockController(Unlocks unlocks, UnlockOrders orders) {
        this.unlocks = unlocks;
        this.orders = orders;
    }

    /** 能不能用、怎么解锁。不登录也能看价格和要看多少秒 */
    @GetMapping
    public Unlocks.Offer offer(Viewer viewer, @RequestParam Item item, @RequestParam(required = false) String target) {
        return unlocks.offer(viewer, item, target);
    }

    @PostMapping("/ad")
    public Unlocks.Ticket start(Viewer viewer, @RequestBody Wanted w) {
        return unlocks.start(viewer, w.item(), w.target());
    }

    @PostMapping("/ad/{ticket}/done")
    public Unlocks.Offer finish(Viewer viewer, @PathVariable String ticket, @RequestBody Done d) {
        return unlocks.finish(viewer, ticket, Boolean.TRUE.equals(d.house()));
    }

    @PostMapping("/pay")
    public UnlockOrders.Paid pay(Viewer viewer, Lang lang, @RequestBody Wanted w) {
        return orders.pay(viewer, w.item(), w.target(), lang);
    }

    @GetMapping("/orders")
    public List<UnlockOrders.Order> mine(Viewer viewer) {
        return orders.mine(viewer);
    }

    @PostMapping("/orders/{no}/check")
    public UnlockOrders.Order check(Viewer viewer, @PathVariable String no) {
        return orders.check(viewer, no);
    }

    @PostMapping("/orders/{no}/refund")
    public UnlockOrders.Order refund(Viewer viewer, @PathVariable String no) {
        return orders.refund(viewer, no);
    }
}
