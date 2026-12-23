package com.soulatlys.matter;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.tarot.TarotService;
import com.soulatlys.usage.DailyUsageService;
import java.time.LocalDate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** 首页回看：每次最多给一件，先问约好的事，没有时才是昨天的牌。以及要不要自动记下每次占卜 */
@RestController
@RequestMapping("/api/readings")
public class ReadingsController {

    public record Yesterday(String date, TarotService.Card card) {}

    public record Back(MatterService.Brief matter, Yesterday yesterday) {}

    public record EchoRequest(LocalDate date, Boolean echo) {}

    /** keep 为 null 表示还没问过 */
    public record Keep(Boolean keep) {}

    private record KeepRow(Boolean keepReadings) {}

    private final MatterService matters;
    private final TarotService tarot;
    private final Times times;
    private final JdbcClient db;

    public ReadingsController(MatterService matters, TarotService tarot, Times times, JdbcClient db) {
        this.matters = matters;
        this.tarot = tarot;
        this.times = times;
        this.db = db;
    }

    @GetMapping("/back")
    @Transactional(readOnly = true)
    public Back back(Viewer viewer, Lang lang) {
        var due = viewer.loggedIn() ? matters.due(viewer.userId()) : null;
        if (due != null) return new Back(due, null);
        var day = times.today().minusDays(1);
        return db.sql("""
                        select detail from daily_usage where subject_key = :s and kind = :k and tokyo_date = :d
                          and detail is not null and echo is null""")
                .param("s", viewer.subjectKey()).param("k", DailyUsageService.DAILY_TAROT).param("d", day).query(String.class).optional()
                .map(code -> new Back(null, new Yesterday(day.toString(), tarot.card(code, lang))))
                .orElseGet(() -> new Back(null, null));
    }

    /** 昨天的牌有没有共鸣。只收昨天的，隔天自动不再问 */
    @PostMapping("/echo")
    @Transactional
    public void echo(Viewer viewer, @RequestBody EchoRequest req) {
        if (req.echo() == null || !times.today().minusDays(1).equals(req.date())) throw ApiException.conflict("ECHO_EXPIRED", "这张牌已经不用回看了");
        db.sql("update daily_usage set echo = :e where subject_key = :s and kind = :k and tokyo_date = :d and detail is not null")
                .param("e", req.echo()).param("s", viewer.subjectKey()).param("k", DailyUsageService.DAILY_TAROT).param("d", req.date()).update();
    }

    @GetMapping("/keep")
    @Transactional(readOnly = true)
    public Keep keep(Viewer viewer) {
        return new Keep(db.sql("select keep_readings from app_user where id = :u").param("u", viewer.requireUser())
                .query(KeepRow.class).single().keepReadings());
    }

    @PutMapping("/keep")
    @Transactional
    public Keep keep(Viewer viewer, @RequestBody Keep req) {
        if (req.keep() == null) throw ApiException.badRequest("KEEP_INVALID", "请选择记或不记");
        db.sql("update app_user set keep_readings = :k where id = :u").param("k", req.keep()).param("u", viewer.requireUser()).update();
        return req;
    }
}
