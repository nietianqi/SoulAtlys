package com.soulatlys.tarot;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class DiscoveryController {
    private final ContentService content;
    private final Times times;

    public DiscoveryController(ContentService content, Times times) {
        this.content = content;
        this.times = times;
    }

    /** theme、overview、love、work、step 来自本期主题；focus 是这个星座的相处提示 */
    public record Outlook(String start, String end, String sign, String theme, String overview, String focus, String love, String work, String step) {}

    /** 周期文案按东京日期编排。四语使用同一索引，不做天体位置预测。 */
    @GetMapping("/zodiac/{sign}/outlook")
    public Outlook outlook(@PathVariable String sign, @RequestParam String period, Lang lang) {
        var z = content.sign(sign, lang).orElseThrow(() -> ApiException.notFound("SIGN_NOT_FOUND", "星座无效"));
        LocalDate today = times.today();
        var start = switch (period) {
            case "week" -> today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case "month" -> today.withDayOfMonth(1);
            default -> throw ApiException.badRequest("PERIOD_INVALID", "请选择周或月");
        };
        var end = period.equals("week") ? start.plusDays(6) : start.with(TemporalAdjusters.lastDayOfMonth());
        long cycle = period.equals("week") ? start.toEpochDay() / 7 : start.getYear() * 12L + start.getMonthValue();
        var texts = content.outlook(lang);
        // 十二星座错开取，段数不限。段数是 5 的倍数时每次错开 5 段会撞上，改成错开 1 段
        int step = texts.size() % 5 == 0 ? 1 : 5;
        var text = texts.get(Math.floorMod(cycle + content.zodiac(lang).indexOf(z) * step, texts.size()));
        return new Outlook(start.toString(), end.toString(), z.name(), text.theme(), text.overview(), z.profile().tip(),
                text.people(), text.work(), text.step());
    }
}
