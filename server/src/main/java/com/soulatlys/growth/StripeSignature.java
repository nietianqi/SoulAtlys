package com.soulatlys.growth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** 核对 Stripe 通知的签名：用没有改动过的请求正文，和现在相差超过 5 分钟的不收 */
public final class StripeSignature {

    private StripeSignature() {}

    public static boolean valid(String signature, String body, String secret, long nowEpochSecond) {
        if (secret == null || secret.isBlank()) return false;
        try {
            var parts = Arrays.asList(signature.split(","));
            String ts = parts.stream().filter(x -> x.startsWith("t=")).findFirst().orElseThrow().substring(2);
            if (Math.abs((double) nowEpochSecond - Long.parseLong(ts)) > 300) return false;
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal((ts + "." + body).getBytes(StandardCharsets.UTF_8));
            return parts.stream().filter(x -> x.startsWith("v1="))
                    .anyMatch(x -> MessageDigest.isEqual(expected, HexFormat.of().parseHex(x.substring(3))));
        } catch (Exception e) {
            return false;
        }
    }
}
