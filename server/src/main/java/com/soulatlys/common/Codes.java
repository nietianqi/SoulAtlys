package com.soulatlys.common;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/** 对外展示的编号：预约、订单、退款、举报案件。不含账号信息，不能反推出用户。 */
public final class Codes {

    private static final String ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyMMdd");
    private static final SecureRandom RANDOM = new SecureRandom();

    private Codes() {}

    /** 例如 B261218-7KQ2X（B 预约、P 订单、F 退款、R 举报） */
    public static String next(char prefix, LocalDateTime nowUtc) {
        StringBuilder sb = new StringBuilder().append(prefix).append(DAY.format(Times.tokyoDate(nowUtc))).append('-');
        for (int i = 0; i < 5; i++) sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return sb.toString();
    }
}
