package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.tarot.TarotService.DailyCard;
import com.soulatlys.tarot.TarotService.Theme;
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

    public TarotController(TarotService tarot) {
        this.tarot = tarot;
    }

    @PostMapping("/daily")
    public DailyCard draw(Viewer viewer, Lang lang, @RequestBody(required = false) DrawRequest req) {
        return tarot.draw(viewer, req == null ? null : req.theme(), lang);
    }

    @GetMapping("/daily")
    public DailyCard today(Viewer viewer, Lang lang, @RequestParam(required = false) Theme theme) {
        return tarot.today(viewer, theme, lang);
    }
}
