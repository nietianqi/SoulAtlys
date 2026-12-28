package com.soulatlys.community;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

/**
 * 每日心灵话题：东京时间每天一题，四周一轮。问题的文字在前端按语言显示，这里只有编号和归到哪个板块。
 * 同一题四周回来一次，之前的回答仍列在下面。
 */
public final class Topics {

    public record Topic(String code, String board) {}

    /** 每行一周，周一到周日。要加就整周整周地加，编号最多 16 个字符 */
    static final List<Topic> ALL = List.of(
            new Topic("TIRED", "JAPAN_LIFE"), new Topic("NEED", "LOVE"), new Topic("FRIENDS", "JAPAN_LIFE"), new Topic("ABROAD", "JAPAN_LIFE"),
                    new Topic("THANKS", "JAPAN_LIFE"), new Topic("CHOICE", "LOVE"), new Topic("NEXT_WEEK", "JAPAN_LIFE"),
            new Topic("SMALL_JOY", "JAPAN_LIFE"), new Topic("UNSAID", "LOVE"), new Topic("REPLY", "LOVE"), new Topic("HOMESICK", "JAPAN_LIFE"),
                    new Topic("COMFORT", "JAPAN_LIFE"), new Topic("BREAKUP", "LOVE"), new Topic("REST", "JAPAN_LIFE"),
            new Topic("BOUNDARY", "JAPAN_LIFE"), new Topic("LOVED", "LOVE"), new Topic("ALONE", "JAPAN_LIFE"), new Topic("CULTURE", "JAPAN_LIFE"),
                    new Topic("BETTER", "JAPAN_LIFE"), new Topic("LETTER", "LOVE"), new Topic("HABIT", "JAPAN_LIFE"),
            new Topic("STRESS", "JAPAN_LIFE"), new Topic("FIGHT", "LOVE"), new Topic("KINDNESS", "JAPAN_LIFE"), new Topic("WORDS", "JAPAN_LIFE"),
                    new Topic("LET_GO", "JAPAN_LIFE"), new Topic("CRUSH", "LOVE"), new Topic("LOOK_FORWARD", "JAPAN_LIFE"));

    /** 主页和话题页列最近几天的 */
    private static final int RECENT = 7;

    private Topics() {}

    /** 1970 年 1 月 1 日是周四，加 3 以后周一正好落在每一行的开头 */
    static Topic on(LocalDate date) {
        return ALL.get((int) Math.floorMod(date.toEpochDay() + 3, (long) ALL.size()));
    }

    static Optional<Topic> find(String code) {
        return ALL.stream().filter(t -> t.code().equals(code)).findFirst();
    }

    /** 今天这一题在最前，后面是昨天、前天……的 */
    static List<String> recent(LocalDate today) {
        return IntStream.range(0, RECENT).mapToObj(n -> on(today.minusDays(n)).code()).toList();
    }
}
