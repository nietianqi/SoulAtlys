package com.soulatlys.tarot;

import com.soulatlys.tarot.TarotService.Theme;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * 塔罗牌阵。名称和每个位置的提问在 content/&lt;语言&gt;/spreads.json。
 * 每个位置写清楚用牌的哪一段文字：LOVE、PEOPLE、WORK、SELF 是放到那个主题里的解读，
 * MEANING 是牌义，WATCH 是要留意的地方，ACT 是可以做的一小步。
 */
public enum Spread {
    NOW(Group.DAILY, Period.DAY, "WATCH SELF ACT", 0, 2),
    TIME(Group.DAILY, Period.DAY, "MEANING SELF ACT", 0, 1, 1, 2),
    WEEK(Group.DAILY, Period.WEEK, "ACT ACT ACT ACT ACT ACT ACT", 0, 6),
    YEAR(Group.DAILY, Period.YEAR, "MEANING MEANING MEANING MEANING MEANING MEANING MEANING MEANING MEANING MEANING MEANING MEANING", 0, 11),
    LOVE(Group.LOVE, Period.DAY, "LOVE MEANING ACT", 0, 1, 1, 2),
    CRUSH(Group.LOVE, Period.DAY, "LOVE MEANING WATCH SELF ACT", 0, 1, 2, 3),
    REPAIR(Group.LOVE, Period.DAY, "WATCH LOVE WATCH PEOPLE ACT", 0, 1, 2, 3),
    CHOICE(Group.LIFE, Period.DAY, "SELF MEANING WATCH MEANING WATCH", 1, 3, 2, 4),
    CAREER(Group.LIFE, Period.DAY, "WORK MEANING WATCH WORK ACT", 1, 2, 3, 4),
    MONEY(Group.LIFE, Period.DAY, "MEANING WATCH ACT", 0, 2),
    SELF(Group.SELF, Period.DAY, "PEOPLE SELF WATCH SELF MEANING ACT", 0, 1, 2, 3),
    CELTIC(Group.SELF, Period.DAY, "SELF WATCH MEANING MEANING LOVE ACT SELF PEOPLE WATCH MEANING", 0, 1, 4, 5);

    public enum Group { DAILY, LOVE, LIFE, SELF }

    /** 多久可以抽一副新的 */
    public enum Period {
        DAY, WEEK, YEAR;

        /** 今天抽的话，这个周期从哪天开始。年度从这个月起算，十二月抽也有完整的十二个月 */
        LocalDate start(LocalDate today) {
            return switch (this) {
                case DAY -> today;
                case WEEK -> today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                case YEAR -> today.withDayOfMonth(1);
            };
        }

        LocalDate end(LocalDate start) {
            return switch (this) {
                case DAY -> start;
                case WEEK -> start.plusDays(6);
                case YEAR -> start.plusMonths(12).minusDays(1);
            };
        }

        /** 从这一天或之后开始的，现在还没结束 */
        LocalDate oldest(LocalDate today) {
            return this == YEAR ? start(today).minusMonths(11) : start(today);
        }
    }

    enum Text {
        LOVE, PEOPLE, WORK, SELF, MEANING, WATCH, ACT;

        Theme theme() {
            return ordinal() < 4 ? Theme.valueOf(name()) : null;
        }
    }

    public final Group group;
    public final Period period;
    final List<Text> places;
    /** 放在一起看的位置，两个一组 */
    final List<int[]> pairs;

    Spread(Group group, Period period, String places, int... pairs) {
        this.group = group;
        this.period = period;
        this.places = Arrays.stream(places.split(" ")).map(Text::valueOf).toList();
        var list = new java.util.ArrayList<int[]>();
        for (int i = 0; i < pairs.length; i += 2) list.add(new int[] {pairs[i], pairs[i + 1]});
        this.pairs = Collections.unmodifiableList(list);
    }

    public int size() {
        return places.size();
    }

    /** 每周和年度的位置名按日期写，内容文件里只有一句提问 */
    public int texts() {
        return period == Period.DAY ? size() : 1;
    }
}
