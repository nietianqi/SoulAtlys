package com.soulatlys.config;

import com.soulatlys.common.Times;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 校正以前由 JPA 实体写入的时间。
 *
 * <p>原来的配置（hibernate.jdbc.time_zone=UTC）把已经是 UTC 的时间当成本机时间，又往 UTC 换算了一次，
 * 东京时区的机器上会早存 9 小时。直接写 SQL 的表一直是对的，不动。
 *
 * <p>差多少由写入时机器的时区决定，和现在升级用的机器无关，所以由 app.legacy-time-zone 说明：
 * 填 UTC 时不会改动任何数据，有数据却没填就不升级（见 {@link LegacyTimesGuard}）。新库没有旧数据，不用填。
 */
@Component
public class V15__Correct_entity_times extends BaseJavaMigration {

    /** 只由实体写入的时间列。以后不要往这里加：新写入的时间已经是对的 */
    static final Map<String, List<String>> COLUMNS = new LinkedHashMap<>();

    static {
        COLUMNS.put("app_user", List.of("terms_accepted_at", "created_at", "closed_at"));
        COLUMNS.put("login_code", List.of("expires_at", "created_at"));
        COLUMNS.put("session_token", List.of("expires_at", "created_at"));
        COLUMNS.put("journal_entry", List.of("step_at", "remind_at", "created_at", "updated_at"));
        COLUMNS.put("quiz_attempt", List.of("created_at"));
    }

    private final String zone;

    public V15__Correct_entity_times(@Value("${app.legacy-time-zone:}") String zone) {
        this.zone = zone;
    }

    @Override
    public void migrate(Context context) throws SQLException {
        Connection db = context.getConnection();
        if (LegacyTimesGuard.hasRows(db)) correct(db, LegacyTimesGuard.zone(zone));
    }

    static void correct(Connection db, ZoneId zone) throws SQLException {
        correctCopiedMoods(db, zone);
        for (var table : COLUMNS.entrySet()) correctTable(db, zone, table.getKey(), table.getValue());
    }

    /** 早存的时间 → 当时真正要存的 UTC 时间 */
    static LocalDateTime corrected(LocalDateTime stored, ZoneId zone) {
        return stored == null ? null : stored.atZone(ZoneOffset.UTC).withZoneSameInstant(zone).toLocalDateTime();
    }

    private static void correctTable(Connection db, ZoneId zone, String table, List<String> columns) throws SQLException {
        String sets = String.join(", ", columns.stream().map(c -> c + " = ?").toList());
        try (var read = db.prepareStatement("select id, " + String.join(", ", columns) + " from " + table);
                var write = db.prepareStatement("update " + table + " set " + sets + " where id = ?");
                var rows = read.executeQuery()) {
            int waiting = 0;
            while (rows.next()) {
                for (int i = 0; i < columns.size(); i++) {
                    write.setObject(i + 1, corrected(rows.getObject(i + 2, LocalDateTime.class), zone));
                }
                write.setLong(columns.size() + 1, rows.getLong(1));
                write.addBatch();
                if (++waiting % 500 == 0) write.executeBatch();
            }
            write.executeBatch();
        }
    }

    private record Mood(long userId, LocalDate date, LocalDateTime updatedAt) {}

    /**
     * V5 把旧记录上的心情搬到情绪日历时，照抄了早存的时间，日期也是按它算的，可能早一天。
     * 这些行的时间和原记录分毫不差，据此认出来。改日期时从后往前，那天已有心情就保留原样。
     */
    private static void correctCopiedMoods(Connection db, ZoneId zone) throws SQLException {
        List<Mood> copied = new ArrayList<>();
        try (var read = db.prepareStatement("""
                        select m.user_id, m.mood_date, m.updated_at from mood_day m
                        where exists (select 1 from journal_entry e where e.user_id = m.user_id and e.created_at = m.updated_at)
                        order by m.mood_date desc""");
                var rows = read.executeQuery()) {
            while (rows.next()) {
                copied.add(new Mood(rows.getLong(1), rows.getObject(2, LocalDate.class), rows.getObject(3, LocalDateTime.class)));
            }
        }
        try (var taken = db.prepareStatement("select 1 from mood_day where user_id = ? and mood_date = ?");
                var write = db.prepareStatement("update mood_day set mood_date = ?, updated_at = ? where user_id = ? and mood_date = ?")) {
            for (Mood m : copied) {
                LocalDateTime at = corrected(m.updatedAt(), zone);
                LocalDate date = Times.tokyoDate(at);
                if (!date.equals(m.date())) {
                    taken.setLong(1, m.userId());
                    taken.setObject(2, date);
                    try (var found = taken.executeQuery()) {
                        if (found.next()) date = m.date();
                    }
                }
                write.setObject(1, date);
                write.setObject(2, at);
                write.setLong(3, m.userId());
                write.setObject(4, m.date());
                write.executeUpdate();
            }
        }
    }
}
