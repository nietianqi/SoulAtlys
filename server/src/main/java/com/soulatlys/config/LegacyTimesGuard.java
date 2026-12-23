package com.soulatlys.config;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.Arrays;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.stereotype.Component;

/**
 * 升级旧库前的检查。V15 要按旧版写入时机器的时区校正时间，从数据里看不出是哪个时区，
 * 猜错会把原本正确的时间改错，所以旧库里有数据时必须用 app.legacy-time-zone 明确说明，没说明就不升级。
 *
 * <p>检查放在迁移开始之前：MySQL 上迁移中途报错会留下失败记录，要手工修复才能再启动。
 */
@Component
public class LegacyTimesGuard implements FlywayMigrationStrategy {

    private final String zone;

    public LegacyTimesGuard(@Value("${app.legacy-time-zone:}") String zone) {
        this.zone = zone;
    }

    @Override
    public void migrate(Flyway flyway) {
        var info = flyway.info();
        boolean pending = Arrays.stream(info.pending())
                .anyMatch(m -> m.getVersion() != null && "15".equals(m.getVersion().getVersion()));
        if (pending && info.current() != null) {
            try (var db = flyway.getConfiguration().getDataSource().getConnection()) {
                if (hasRows(db)) zone(zone);
            } catch (SQLException e) {
                throw new IllegalStateException("升级前检查旧数据失败", e);
            }
        }
        flyway.migrate();
    }

    static ZoneId zone(String setting) {
        if (setting == null || setting.isBlank()) {
            throw new IllegalStateException("""
                    数据库里有旧版写入的数据，升级要校正其中的时间，请先说明旧版后端运行时所在的时区，再启动一次：
                      旧版在东京时区的机器上运行：环境变量 LEGACY_TIME_ZONE=Asia/Tokyo（时间往后校正 9 小时）
                      旧版在 UTC 时区的服务器上运行：LEGACY_TIME_ZONE=UTC（时间本来就对，不改动）
                    升级前请先备份数据库。这次没有改动任何数据。""");
        }
        try {
            return ZoneId.of(setting.strip());
        } catch (DateTimeException e) {
            throw new IllegalStateException("LEGACY_TIME_ZONE 不是有效的时区：" + setting + "，应为 Asia/Tokyo、UTC 这样的写法", e);
        }
    }

    /** V15 要校正的表里有没有数据。这些表都是 V1 建的 */
    static boolean hasRows(Connection db) throws SQLException {
        for (String table : V15__Correct_entity_times.COLUMNS.keySet()) {
            try (var s = db.createStatement(); var r = s.executeQuery("select 1 from " + table + " limit 1")) {
                if (r.next()) return true;
            }
        }
        return false;
    }
}
