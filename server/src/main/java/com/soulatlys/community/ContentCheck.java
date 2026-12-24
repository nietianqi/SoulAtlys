package com.soulatlys.community;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 发布前的自动检查（PRD F07 审核状态）。命中时帖子和普通评论先不公开，交对应语种版主；
 * 认证咨询师的回应留联系方式或站外链接时直接拦截。这只是第一道筛选，词表需由各语种版主持续维护。
 */
public final class ContentCheck {

    public enum Flag { CONTACT, LINK, PAYMENT, FORTUNE_SERVICE, IMPERSONATION }

    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+\\.[\\w.-]+");
    private static final Pattern PHONE = Pattern.compile("(?:\\+?\\d[\\s\\-－ー‐]?){10,}");
    private static final Pattern CONTACT_APP = Pattern.compile(
            "(?<![a-z])(line|ｌｉｎｅ|ライン|微信|wechat|weixin|vx|kakao(?:talk)?|카카오톡|카톡|telegram|whatsapp|instagram|インスタ|qq)"
                    + "\\s*(id|ＩＤ|号|號|账号|帳號|アカウント|交換|交换|추가|아이디|[:：@])",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern ASK_CONTACT = Pattern.compile(
            "加我|私聊我|私信我|联系我|聯繫我|dmください|連絡ください|연락\\s*주세요|dm me|message me privately", Pattern.CASE_INSENSITIVE);
    private static final Pattern LINK = Pattern.compile(
            "https?://|www\\.|\\b[\\w-]+\\.(com|net|org|jp|cn|kr|io|me|co|app|link|ly|page|site)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAYMENT = Pattern.compile(
            "paypay|振込|振り込み|口座|支付宝|alipay|微信支付|转账|轉帳|收款|계좌|송금|bank transfer|venmo|paypal", Pattern.CASE_INSENSITIVE);
    private static final Pattern FORTUNE_SERVICE = Pattern.compile(
            "代占|帮人占卜|帮你占卜|接单|付费占卜|占卜收费|鑑定します|鑑定受付|占います|有料鑑定|점\\s*봐\\s*드|타로\\s*상담\\s*해\\s*드|paid readings?|readings? for (a )?fee",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern IMPERSONATION = Pattern.compile(
            "我是(心理)?咨询师|我是心理师|我是心理医生|カウンセラーです|心理士です|i'?m an? (licensed )?(counselor|therapist|psychologist)|i am an? (licensed )?(counselor|therapist|psychologist)|상담사입니다|심리상담사예요",
            Pattern.CASE_INSENSITIVE);

    /** 一条回应至少要有这么多格文字才算接住了对方：汉字、假名、韩文一个算两格，其他文字一个算一格 */
    static final int MIN_WIDTH = 8;

    private ContentCheck() {}

    /** 有没有实际内容。只有表情、符号、“加油”这样一两个字，或同一个字重复很多遍的不算 */
    public static boolean meaningful(String text) {
        int width = 0;
        var kinds = new HashSet<Integer>();
        for (int c : text.codePoints().filter(Character::isLetterOrDigit).toArray()) {
            kinds.add(c);
            width += switch (Character.UnicodeScript.of(c)) {
                case HAN, HIRAGANA, KATAKANA, HANGUL -> 2;
                default -> 1;
            };
        }
        return width >= MIN_WIDTH && kinds.size() >= 3;
    }

    public static List<Flag> check(String... texts) {
        String t = String.join("\n", texts).toLowerCase(Locale.ROOT);
        List<Flag> flags = new ArrayList<>();
        if (EMAIL.matcher(t).find() || PHONE.matcher(t).find() || CONTACT_APP.matcher(t).find() || ASK_CONTACT.matcher(t).find()) {
            flags.add(Flag.CONTACT);
        }
        if (LINK.matcher(t).find()) flags.add(Flag.LINK);
        if (PAYMENT.matcher(t).find()) flags.add(Flag.PAYMENT);
        if (FORTUNE_SERVICE.matcher(t).find()) flags.add(Flag.FORTUNE_SERVICE);
        if (IMPERSONATION.matcher(t).find()) flags.add(Flag.IMPERSONATION);
        return flags;
    }
}
