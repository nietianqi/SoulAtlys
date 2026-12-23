package com.soulatlys.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.ZoneId;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;

/** 按真实的先后重演一遍：旧版早存 9 小时 → V5 照抄心情 → V15 校正 */
class CorrectEntityTimesTest {

    private static final String OPTIONS = ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=VALUE;DB_CLOSE_DELAY=-1";

    @Test
    void timesWrittenInTokyoAreMovedForwardNineHours() throws Exception {
        try (var db = oldDatabase("tokyo")) {
            V15__Correct_entity_times.correct(db, ZoneId.of("Asia/Tokyo"));

            assertThat(row(db, "select terms_accepted_at, created_at, closed_at from app_user where id = 1"))
                    .isEqualTo("2026-12-18 03:19:39.575762|2026-12-18 03:19:39.575762|null");
            assertThat(row(db, "select closed_at from app_user where id = 2")).isEqualTo("2027-01-01 00:00:00");
            assertThat(row(db, "select expires_at, created_at from login_code")).isEqualTo("2026-12-18 03:29:00|2026-12-18 03:19:00");
            assertThat(row(db, "select expires_at, created_at from session_token")).isEqualTo("2027-01-17 03:19:00|2026-12-18 03:19:00");
            assertThat(row(db, "select created_at from quiz_attempt")).isEqualTo("2026-12-18 03:19:02.529573");
            assertThat(row(db, "select step_at, remind_at, created_at, updated_at from journal_entry where id = 1"))
                    .isEqualTo("2026-12-18 16:30:00|2026-12-21 01:00:00|2026-12-18 16:30:00|2026-12-18 16:30:00");
            // 一直写对的表不动
            assertThat(row(db, "select created_at from notification")).isEqualTo("2026-12-18 16:30:00");
        }
    }

    /** 东京 0–9 点写的心情，V5 归到了前一天；连着两天都这样时要一起往后挪，不能互相顶掉 */
    @Test
    void moodsCopiedByV5ReturnToTheirOwnDay() throws Exception {
        try (var db = oldDatabase("moods")) {
            assertThat(rows(db, "select mood_date from mood_day where user_id = 1 order by mood_date")).isEqualTo("2026-12-18 2026-12-19");
            // 用户 2 后来自己在 19 日记过心情
            run(db, "insert into mood_day (user_id, mood_date, mood, updated_at) values (2, '2026-12-19', 4, '2026-12-19 05:00:00')");

            V15__Correct_entity_times.correct(db, ZoneId.of("Asia/Tokyo"));

            assertThat(rows(db, "select concat(mood_date, '=', mood) from mood_day where user_id = 1 order by mood_date"))
                    .isEqualTo("2026-12-19=1 2026-12-20=3");
            assertThat(row(db, "select updated_at from mood_day where user_id = 1 and mood = 1")).isEqualTo("2026-12-18 16:30:00");
            assertThat(rows(db, "select concat(mood_date, '=', mood) from mood_day where user_id = 2 order by mood_date"))
                    .isEqualTo("2026-12-18=2 2026-12-19=4");
            assertThat(row(db, "select updated_at from mood_day where user_id = 2 and mood = 4")).isEqualTo("2026-12-19 05:00:00");
        }
    }

    /** 服务器时区是 UTC 时，原来就没有存错 */
    @Test
    void nothingChangesOnAServerThatRunsInUtc() throws Exception {
        try (var db = oldDatabase("utc")) {
            V15__Correct_entity_times.correct(db, ZoneId.of("UTC"));
            assertThat(row(db, "select created_at from quiz_attempt")).isEqualTo("2026-12-17 18:19:02.529573");
            assertThat(row(db, "select step_at, remind_at from journal_entry where id = 1")).isEqualTo("2026-12-18 07:30:00|2026-12-20 16:00:00");
        }
    }

    /** 旧库里有数据却没说明时区：不升级、不改数据、不留失败记录；说明后可以直接升级 */
    @Test
    void anOldDatabaseIsNotUpgradedUntilItsTimeZoneIsStated() throws Exception {
        try (var db = oldDatabase("guard")) {
            for (String unclear : new String[] {"", "Tokyo time"}) {
                assertThatThrownBy(() -> upgrade("guard", unclear)).isInstanceOf(IllegalStateException.class).hasMessageContaining("LEGACY_TIME_ZONE");
                assertThat(row(db, "select max(cast(\"version\" as int)), min(cast(\"success\" as int)) from \"flyway_schema_history\"")).isEqualTo("14|1");
                assertThat(row(db, "select created_at from quiz_attempt")).isEqualTo("2026-12-17 18:19:02.529573");
            }
            upgrade("guard", "Asia/Tokyo");
            assertThat(row(db, "select created_at from quiz_attempt")).isEqualTo("2026-12-18 03:19:02.529573");
        }
    }

    /** 旧版在 UTC 服务器上写的库，换到东京时区的机器上升级也不改动 */
    @Test
    void aDatabaseWrittenInUtcIsLeftAloneWhereverItIsUpgraded() throws Exception {
        var machine = java.util.TimeZone.getDefault();
        try (var db = oldDatabase("moved")) {
            java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Asia/Tokyo"));
            upgrade("moved", "UTC");
            assertThat(row(db, "select expires_at, created_at from login_code")).isEqualTo("2026-12-17 18:29:00|2026-12-17 18:19:00");
            assertThat(row(db, "select created_at from quiz_attempt")).isEqualTo("2026-12-17 18:19:02.529573");
        } finally {
            java.util.TimeZone.setDefault(machine);
        }
    }

    /** 新库没有旧数据，不用说明时区 */
    @Test
    void aNewDatabaseNeedsNoTimeZone() throws Exception {
        upgrade("fresh", "");
        try (var db = DriverManager.getConnection("jdbc:h2:mem:times-fresh" + OPTIONS, "sa", "")) {
            assertThat(row(db, "select count(*) from \"flyway_schema_history\" where \"version\" = '15' and \"success\"")).isEqualTo("1");
        }
    }

    /** 和后端启动时一样：先检查，再升级到最新 */
    private static void upgrade(String name, String zone) {
        new LegacyTimesGuard(zone).migrate(Flyway.configure().dataSource("jdbc:h2:mem:times-" + name + OPTIONS, "sa", "")
                .locations("classpath:db/migration").javaMigrations(new V15__Correct_entity_times(zone)).load());
    }

    /** 建到 V4，写入东京时区的旧版会存下的值，再升级到 V14 */
    private static Connection oldDatabase(String name) throws SQLException {
        String url = "jdbc:h2:mem:times-" + name + OPTIONS;
        var db = DriverManager.getConnection(url, "sa", "");
        flyway(url, "4").migrate();
        run(db, """
                insert into app_user (id, email, display_name, locale, terms_accepted_at, created_at) values
                (1, 'a@example.test', 'a', 'zh-Hans', '2026-12-17 18:19:39.575762', '2026-12-17 18:19:39.575762'),
                (2, 'b@example.test', 'b', 'ja', '2026-12-17 18:19:40', '2026-12-17 18:19:40')""");
        run(db, "insert into login_code (email, code_hash, expires_at, attempts, consumed, created_at) values ('a@example.test', 'x', '2026-12-17 18:29:00', 0, true, '2026-12-17 18:19:00')");
        run(db, "insert into session_token (user_id, token_hash, expires_at, created_at) values (1, 'x', '2027-01-16 18:19:00', '2026-12-17 18:19:00')");
        run(db, "insert into quiz_attempt (quiz_slug, quiz_version, counts, created_at) values ('intimacy', 'v1', 'WAIT:1', '2026-12-17 18:19:02.529573')");
        // 东京 12-19 01:30、12-20 01:30、12-19 01:30（用户 2），早存 9 小时
        run(db, """
                insert into journal_entry (id, user_id, body, mood, created_at) values
                (1, 1, '一', 1, '2026-12-18 07:30:00'), (2, 1, '二', 3, '2026-12-19 07:30:00'), (3, 2, '三', 2, '2026-12-18 07:30:00')""");
        flyway(url, "14").migrate();
        run(db, "update journal_entry set step_at = created_at, remind_at = '2026-12-20 16:00:00' where id = 1");
        run(db, "update app_user set closed_at = '2026-12-31 15:00:00' where id = 2");
        run(db, "insert into notification (user_id, kind, params, created_at) values (1, 'REVIEW_REMINDER', '{}', '2026-12-18 16:30:00')");
        return db;
    }

    private static Flyway flyway(String url, String target) {
        return Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target(target).load();
    }

    private static void run(Connection db, String sql) throws SQLException {
        try (var s = db.createStatement()) {
            s.executeUpdate(sql);
        }
    }

    private static String row(Connection db, String sql) throws SQLException {
        try (var s = db.createStatement(); var r = s.executeQuery(sql)) {
            r.next();
            var out = new StringBuilder(String.valueOf(r.getString(1)));
            for (int i = 2; i <= r.getMetaData().getColumnCount(); i++) out.append('|').append(r.getString(i));
            return out.toString();
        }
    }

    private static String rows(Connection db, String sql) throws SQLException {
        try (var s = db.createStatement(); var r = s.executeQuery(sql)) {
            var out = new StringBuilder();
            while (r.next()) out.append(out.isEmpty() ? "" : " ").append(r.getString(1));
            return out.toString();
        }
    }
}
