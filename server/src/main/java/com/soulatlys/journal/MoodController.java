package com.soulatlys.journal;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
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
 */
@RestController
@RequestMapping("/api/moods")
public class MoodController {

    public record MoodDay(String date, int mood, String note) {}

    public record SetRequest(@NotNull @Min(0) @Max(4) Integer mood, @Size(max = 200) String note) {}

    public record Saved(MoodDay day, boolean crisis) {}

    private record Row(LocalDate moodDate, int mood, String note) {}

    private final JdbcClient db;
    private final Times times;
    private final SafetyService safety;

    public MoodController(JdbcClient db, Times times, SafetyService safety) {
        this.db = db;
        this.times = times;
        this.safety = safety;
    }

    public record Day(String date, Integer mood, int reflections) {}
    public record Week(List<Day> days, int recorded, int reflections) {}

    /** 本人最近七个东京自然日。只读取日期、等级与次数，不取备注、正文或测评结果。 */
    @GetMapping("/week")
    @Transactional(readOnly = true)
    public Week week(Viewer viewer) {
        long u = viewer.requireUser();
        LocalDate end = times.today();
        LocalDate start = end.minusDays(6);
        var levels = new java.util.HashMap<LocalDate,Integer>();
        db.sql("select mood_date,mood from mood_day where user_id=:u and mood_date between :s and :e")
            .param("u",u).param("s",start).param("e",end)
            .query((rs,i)->java.util.Map.entry(rs.getObject(1,LocalDate.class),rs.getInt(2))).list()
            .forEach(row->levels.put(row.getKey(),row.getValue()));
        var counts = new int[7];
        var instants = db.sql("""
            select created_at from journal_entry where user_id=:u and source_kind='REFLECTION'
            and created_at>=:s and created_at<:e
            """).param("u",u).param("s",Times.tokyoStartUtc(start)).param("e",Times.tokyoStartUtc(end.plusDays(1)))
            .query(java.time.LocalDateTime.class).list();
        for (var time : instants) counts[(int)(Times.tokyoDate(time).toEpochDay()-start.toEpochDay())]++;
        var days = java.util.stream.IntStream.range(0,7).mapToObj(i->{
            var date=start.plusDays(i);
            return new Day(date.toString(),levels.get(date),counts[i]);
        }).toList();
        return new Week(days,levels.size(),instants.size());
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<MoodDay> list(Viewer viewer, @RequestParam String from, @RequestParam String to) {
        long userId = viewer.requireUser();
        var range = JournalController.range(from, to);
        return db.sql("select mood_date, mood, note from mood_day where user_id = :u and mood_date between :a and :b order by mood_date")
                .param("u", userId).param("a", range[0]).param("b", range[1])
                .query(Row.class).list().stream()
                .map(r -> new MoodDay(r.moodDate().toString(), r.mood(), r.note()))
                .toList();
    }

    @PutMapping("/{date}")
    @Transactional
    public Saved set(Viewer viewer, @PathVariable String date, @Valid @RequestBody SetRequest req) {
        long userId = viewer.requireUser();
        var day = day(date);
        String note = JournalController.clean(req.note());
        var now = times.nowUtc();
        int n = db.sql("update mood_day set mood = :m, note = :n, updated_at = :t where user_id = :u and mood_date = :d")
                .param("m", req.mood()).param("n", note).param("t", now).param("u", userId).param("d", day).update();
        if (n == 0) {
            db.sql("insert into mood_day (user_id, mood_date, mood, note, updated_at) values (:u, :d, :m, :n, :t)")
                    .param("u", userId).param("d", day).param("m", req.mood()).param("n", note).param("t", now).update();
        }
        return new Saved(new MoodDay(day.toString(), req.mood(), note), note != null && safety.crisis(note));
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
