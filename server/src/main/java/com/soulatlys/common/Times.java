package com.soulatlys.common;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.stereotype.Component;

/**
 * 时间统一从这里取。每日次数按东京日期（0 点重置）；数据库里的时间一律存 UTC。
 */
@Component
public class Times {

    public static final ZoneId TOKYO = ZoneId.of("Asia/Tokyo");

    private final Clock clock;

    public Times(Clock clock) {
        this.clock = clock;
    }

    public LocalDate today() {
        return LocalDate.now(clock.withZone(TOKYO));
    }

    public LocalDateTime nowUtc() {
        return LocalDateTime.now(clock.withZone(ZoneOffset.UTC));
    }

    public static String iso(LocalDateTime utc) {
        return utc == null ? null : utc.toInstant(ZoneOffset.UTC).toString();
    }

    /** UTC 时刻对应的东京日期 */
    public static LocalDate tokyoDate(LocalDateTime utc) {
        return utc.atOffset(ZoneOffset.UTC).atZoneSameInstant(TOKYO).toLocalDate();
    }

    /** 东京某日 0 点对应的 UTC 时刻 */
    public static LocalDateTime tokyoStartUtc(LocalDate date) {
        return date.atStartOfDay(TOKYO).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }

    /** 解析前端传来的 ISO 时刻（带 Z 或时区），转成 UTC */
    public static LocalDateTime parseUtc(String iso) {
        try {
            return java.time.OffsetDateTime.parse(iso).atZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        } catch (java.time.format.DateTimeParseException e) {
            throw ApiException.badRequest("TIME_INVALID", "时间格式不正确");
        }
    }
}
