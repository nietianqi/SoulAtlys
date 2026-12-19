package com.soulatlys.divination;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.divination.LenormandService.DailyPair;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/lenormand")
public class LenormandController {

    private final LenormandService lenormand;

    public LenormandController(LenormandService lenormand) {
        this.lenormand = lenormand;
    }

    @PostMapping("/daily")
    public DailyPair draw(Viewer viewer, Lang lang) {
        return lenormand.draw(viewer, lang);
    }

    @GetMapping("/daily")
    public DailyPair today(Viewer viewer, Lang lang) {
        return lenormand.today(viewer, lang);
    }
}
