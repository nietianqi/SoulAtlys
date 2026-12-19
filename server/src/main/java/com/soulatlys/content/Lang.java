package com.soulatlys.content;

import java.util.Locale;

/**
 * 内容语言（四语同步）。前端每个请求都带 Accept-Language，取第一个认得的语言；
 * 认不出时用简体中文。牌、星座、灵数的编号和抽牌结果与语言无关，换语言只换译文。
 */
public enum Lang {
    ZH_HANS("zh-Hans"),
    JA("ja"),
    EN("en"),
    KO("ko");

    public static final Lang DEFAULT = ZH_HANS;

    private final String tag;

    Lang(String tag) {
        this.tag = tag;
    }

    /** 也是内容文件夹名：content/{tag}/ */
    public String tag() {
        return tag;
    }

    /** 按标签精确匹配（会谈语言、帖子原文语言） */
    public static java.util.Optional<Lang> fromTag(String tag) {
        return java.util.Arrays.stream(values()).filter(l -> l.tag.equals(tag)).findFirst();
    }

    public static Lang fromHeader(String acceptLanguage) {
        if (acceptLanguage == null || acceptLanguage.isBlank()) return DEFAULT;
        try {
            for (Locale.LanguageRange range : Locale.LanguageRange.parse(acceptLanguage)) {
                Lang lang = fromPrimary(range.getRange());
                if (lang != null) return lang;
            }
        } catch (IllegalArgumentException e) {
            // 格式不对的请求头按默认语言处理
        }
        return DEFAULT;
    }

    private static Lang fromPrimary(String range) {
        String primary = range.split("-", 2)[0].toLowerCase(Locale.ROOT);
        return switch (primary) {
            case "zh" -> ZH_HANS;
            case "ja" -> JA;
            case "en" -> EN;
            case "ko" -> KO;
            default -> null;
        };
    }
}
