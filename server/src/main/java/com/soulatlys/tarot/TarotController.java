package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.tarot.TarotService.DailyCard;
import com.soulatlys.tarot.TarotService.Theme;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tarot")
public class TarotController {

    public record DrawRequest(Theme theme) {}

    private final TarotService tarot;

    private final TarotCalendar calendar;

    public TarotController(TarotService tarot, TarotCalendar calendar) {
        this.tarot = tarot;
        this.calendar = calendar;
    }

    @GetMapping("/guide")
    public List<TarotService.GuideCard> guide(Lang lang) {
        return tarot.guide(lang);
    }

    @GetMapping("/calendar")
    public TarotCalendar.Month calendar(Viewer viewer, @RequestParam(required = false) YearMonth month) {
        return calendar.month(viewer, month);
    }

    public record SaveRequest(String code) {}

    @PutMapping("/calendar/{day}")
    public TarotCalendar.Day save(Viewer viewer, @PathVariable LocalDate day, @RequestBody SaveRequest request) {
        return calendar.save(viewer, day, request.code());
    }

    @DeleteMapping("/calendar/{day}")
    public void remove(Viewer viewer, @PathVariable LocalDate day) {
        calendar.remove(viewer, day);
    }

    @PostMapping("/daily")
    public DailyCard draw(Viewer viewer, Lang lang, @RequestBody(required = false) DrawRequest req) {
        var drawn = tarot.draw(viewer, req == null ? null : req.theme(), lang);
        calendar.keep(viewer, drawn);
        return drawn;
    }

    @GetMapping("/daily")
    public DailyCard today(Viewer viewer, Lang lang, @RequestParam(required = false) Theme theme) {
        return tarot.today(viewer, theme, lang);
    }
}
