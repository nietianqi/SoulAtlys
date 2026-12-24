package com.soulatlys.community;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

/**
 * 每日心灵话题：东京时间每天一题，按星期轮换。问题的文字在前端按语言显示，这里只有编号和归到哪个板块。
 * 同一题每周回来一次，之前的回答仍列在下面。
 */
public final class Topics {

    public record Topic(String code, DayOfWeek day, String board) {}

    static final List<Topic> ALL = List.of(
            new Topic("TIRED", DayOfWeek.MONDAY, "JAPAN_LIFE"),
            new Topic("NEED", DayOfWeek.TUESDAY, "LOVE"),
            new Topic("FRIENDS", DayOfWeek.WEDNESDAY, "JAPAN_LIFE"),
            new Topic("ABROAD", DayOfWeek.THURSDAY, "JAPAN_LIFE"),
            new Topic("THANKS", DayOfWeek.FRIDAY, "JAPAN_LIFE"),
            new Topic("CHOICE", DayOfWeek.SATURDAY, "LOVE"),
            new Topic("NEXT_WEEK", DayOfWeek.SUNDAY, "JAPAN_LIFE"));

    private Topics() {}

    static Topic on(LocalDate date) {
        return ALL.get(date.getDayOfWeek().getValue() - 1);
    }

    static Optional<Topic> find(String code) {
        return ALL.stream().filter(t -> t.code().equals(code)).findFirst();
    }

    /** 今天这一题在最前，后面是昨天、前天……的 */
    static List<String> recent(LocalDate today) {
        return IntStream.range(0, ALL.size()).mapToObj(n -> on(today.minusDays(n)).code()).toList();
    }
}
