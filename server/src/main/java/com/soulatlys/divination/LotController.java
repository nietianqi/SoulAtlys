package com.soulatlys.divination;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Features;
import com.soulatlys.content.Lang;
import com.soulatlys.divination.LotService.DailyLot;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 今日一签（PRD F04 第二批·抽签类），M2 之后开放 */
@RestController
@RequestMapping("/api/lots")
public class LotController {

    private final LotService lots;
    private final Features features;

    public LotController(LotService lots, Features features) {
        this.lots = lots;
        this.features = features;
    }

    @PostMapping("/daily")
    public DailyLot draw(Viewer viewer, Lang lang) {
        features.requireDivinationBatch2();
        return lots.draw(viewer, lang);
    }

    @GetMapping("/daily")
    public DailyLot today(Viewer viewer, Lang lang) {
        features.requireDivinationBatch2();
        return lots.today(viewer, lang);
    }
}
