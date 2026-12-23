package com.soulatlys.unlock;

import java.util.Map;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param price 单次价格（日元），0 表示这一项不单卖。Stripe 日元最低收 50
 * @param adSeconds 站内广告看多少秒，0 表示这一项不能看广告
 * @param adUnit 谷歌激励广告的编号。AdSense 写成 ca-pub-发布商编号/广告单元编号，Ad Manager 写成 /网络编号/广告位名称。没填时播放站内自己的广告
 * @param adsPerDay 每人每天最多看几次，0 表示不开广告
 * @param live 正式收款时允许卖哪几项，默认一项都不卖。占卜类要先得到支付渠道的书面同意
 */
@ConfigurationProperties("app.unlock")
public record UnlockSettings(Map<Item, Integer> price, Map<Item, Integer> adSeconds, @DefaultValue("") String adUnit,
                             @DefaultValue("5") int adsPerDay, @DefaultValue({}) Set<Item> live) {

    private static final String ADSENSE = "ca-pub-[0-9]{10,20}/[0-9]{6,20}";

    public UnlockSettings {
        price = price == null ? Map.of() : Map.copyOf(price);
        adSeconds = adSeconds == null ? Map.of() : Map.copyOf(adSeconds);
        live = live == null ? Set.of() : Set.copyOf(live);
        adUnit = adUnit.strip();
        for (var e : price.entrySet()) {
            int yen = e.getValue();
            if (yen != 0 && (yen < 50 || yen > 9800)) throw new IllegalStateException("app.unlock.price." + e.getKey() + " 应为 0，或 50 到 9800 日元");
        }
        for (var e : adSeconds.entrySet()) {
            int s = e.getValue();
            if (s != 0 && (s < 5 || s > 120)) throw new IllegalStateException("app.unlock.ad-seconds." + e.getKey() + " 应为 0，或 5 到 120 秒");
        }
        if (!adUnit.isEmpty() && !adUnit.matches(ADSENSE) && !adUnit.matches("/[0-9]+(,[0-9]+)?(/[A-Za-z0-9_.*!<:()\\-]+)+")) {
            throw new IllegalStateException("app.unlock.ad-unit 应写成 ca-pub-发布商编号/广告单元编号，或 /网络编号/广告位名称");
        }
    }

    int priceOf(Item item) {
        return price.getOrDefault(item, item.price);
    }

    int secondsOf(Item item) {
        return adSeconds.getOrDefault(item, item.seconds);
    }

    /** ADSENSE 和 GOOGLE（Ad Manager）都由谷歌决定一段广告放多久，图片广告最短约 5 秒；HOUSE 是站内自己的广告 */
    String provider() {
        return adUnit.isEmpty() ? "HOUSE" : adUnit.matches(ADSENSE) ? "ADSENSE" : "GOOGLE";
    }

    boolean google() {
        return !adUnit.isEmpty();
    }
}
