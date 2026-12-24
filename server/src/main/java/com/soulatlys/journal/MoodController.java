package com.soulatlys.journal;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.community.Boards;
import com.soulatlys.safety.SafetyService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 情绪日历（PRD F03）：登录用户按东京日期记一个自述状态（0 很低落 … 4 很愉快），备注可空。
 * 每人每日一条，可改、可删；没记的日子就是“未记录”，不补推测值。状态和备注只对本人可见，不进推荐、匹配和统计。
 * 社区的“今日心情”记在同一天这一条的 feeling 里（平静、开心、难过……），和五档状态各记各的：只签到过心情的日子 mood 为空，不替用户换算。
 */
@RestController
@RequestMapping("/api/moods")
public class MoodController {

    /** mood、feeling 至少有一个 */
    public record MoodDay(String date, Integer mood, String note, String feeling) {}

    public record SetRequest(@NotNull @Min(0) @Max(4) Integer mood, @Size(max = 200) String note) {}

    /** 今日心情。note 为空表示不改备注 */
    public record FeelingRequest(@NotNull String feeling, @Size(max = 200) String note) {}

    public record Saved(MoodDay day, boolean crisis) {}

    private record Row(LocalDate moodDate, Integer mood, String note, String feeling) {}

    private final JdbcClient db;
    private final Times times;
    private final SafetyService safety;

    public MoodController(JdbcClient db, Times times, SafetyService safety) {
        this.db = db;
        this.times = times;
        this.safety = safety;
    }

    public record Day(String date, Integer mood, String feeling, int reflections) {}
    public record Week(List<Day> days, int recorded, int reflections) {}

    /** 本人最近七个东京自然日。只读取日期、等级与次数，不取备注、正文或测评结果。 */
    @GetMapping("/week")
    @Transactional(readOnly = true)
    public Week week(Viewer viewer) {
        long u = viewer.requireUser();
        LocalDate end = times.today();
        LocalDate start = end.minusDays(6);
        var moods = new java.util.HashMap<LocalDate,Row>();
        db.sql("select mood_date,mood,null as note,feeling from mood_day where user_id=:u and mood_date between :s and :e")
            .param("u",u).param("s",start).param("e",end).query(Row.class).list().forEach(row->moods.put(row.moodDate(),row));
        var counts = new int[7];
        var instants = db.sql("""
            select created_at from journal_entry where user_id=:u and source_kind='REFLECTION'
            and created_at>=:s and created_at<:e
            """).param("u",u).param("s",Times.tokyoStartUtc(start)).param("e",Times.tokyoStartUtc(end.plusDays(1)))
            .query(java.time.LocalDateTime.class).list();
        for (var time : instants) counts[(int)(Times.tokyoDate(time).toEpochDay()-start.toEpochDay())]++;
        var days = java.util.stream.IntStream.range(0,7).mapToObj(i->{
            var date=start.plusDays(i);
            var row=moods.get(date);
            return new Day(date.toString(),row==null?null:row.mood(),row==null?null:row.feeling(),counts[i]);
        }).toList();
        return new Week(days,moods.size(),instants.size());
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<MoodDay> list(Viewer viewer, @RequestParam String from, @RequestParam String to) {
        long userId = viewer.requireUser();
        var range = JournalController.range(from, to);
        return db.sql("select mood_date, mood, note, feeling from mood_day where user_id = :u and mood_date between :a and :b order by mood_date")
                .param("u", userId).param("a", range[0]).param("b", range[1])
                .query(Row.class).list().stream()
                .map(MoodController::view).toList();
    }

    private static MoodDay view(Row r) {
        return new MoodDay(r.moodDate().toString(), r.mood(), r.note(), r.feeling());
    }

    private Row row(long userId, LocalDate day) {
        return db.sql("select mood_date, mood, note, feeling from mood_day where user_id = :u and mood_date = :d")
                .param("u", userId).param("d", day).query(Row.class).single();
    }

    /** 今日心情：只能记今天，再选一次就换掉；同一天的五档状态和没有改的备注都留着 */
    @PutMapping("/today/feeling")
    @Transactional
    public Saved feeling(Viewer viewer, @Valid @RequestBody FeelingRequest req) {
        long userId = viewer.requireUser();
        if (!Boards.MOODS.contains(req.feeling())) throw ApiException.badRequest("MOOD_REQUIRED", "请选择此刻的心情");
        var day = times.today();
        String note = JournalController.clean(req.note());
        db.sql("""
                        insert into mood_day (user_id, mood_date, feeling, note, updated_at) values (:u, :d, :f, :n, :t)
                        on duplicate key update feeling = :f, note = case when :keep = 1 then note else :n end, updated_at = :t""")
                .param("u", userId).param("d", day).param("f", req.feeling()).param("n", note).param("keep", req.note() == null ? 1 : 0)
                .param("t", times.nowUtc()).update();
        return new Saved(view(row(userId, day)), note != null && safety.crisis(note));
    }

    @PutMapping("/{date}")
    @Transactional
    public Saved set(Viewer viewer, @PathVariable String date, @Valid @RequestBody SetRequest req) {
        long userId = viewer.requireUser();
        var day = day(date);
        String note = JournalController.clean(req.note());
        var now = times.nowUtc();
        db.sql("""
                        insert into mood_day (user_id, mood_date, mood, note, updated_at) values (:u, :d, :m, :n, :t)
                        on duplicate key update mood = :m, note = :n, updated_at = :t""")
                .param("u", userId).param("d", day).param("m", req.mood()).param("n", note).param("t", now).update();
        return new Saved(view(row(userId, day)), note != null && safety.crisis(note));
    }

    @DeleteMapping("/{date}")
    @Transactional
    public ResponseEntity<Void> delete(Viewer viewer, @PathVariable String date) {
        long userId = viewer.requireUser();
        db.sql("delete from mood_day where user_id = :u and mood_date = :d").param("u", userId).param("d", day(date)).update();
        return ResponseEntity.noContent().build();
    }

    /** 只能记今天和过去一年内的东京日期，不能提前记 */
    private LocalDate day(String date) {
        LocalDate d;
        try {
            d = LocalDate.parse(date);
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("DATE_INVALID", "日期格式不正确");
        }
        var today = times.today();
        if (d.isAfter(today) || d.isBefore(today.minusDays(366))) {
            throw ApiException.badRequest("MOOD_DATE_INVALID", "只能记录今天和过去一年内的日子");
        }
        return d;
    }
}
