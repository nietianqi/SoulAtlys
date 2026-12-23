package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.unlock.Item;
import com.soulatlys.unlock.Unlocks;
import com.soulatlys.usage.DailyUsageService;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class DiscoveryController {
    private final ContentService content;
    private final Times times;
    private final AppProperties props;
    private final DailyUsageService usage;
    private final Membership membership;
    private final Unlocks unlocks;

    public DiscoveryController(ContentService content, Times times, AppProperties props, DailyUsageService usage, Membership membership, Unlocks unlocks) {
        this.content = content;
        this.times = times;
        this.props = props;
        this.usage = usage;
        this.membership = membership;
        this.unlocks = unlocks;
    }

    /**
     * sample 是固定示例；eligible 表示现在就能抽自己的（会员，或者有付费、看广告换来的一次）。
     * notes 和 cards 一一对应：现状写要留意的地方，感受写和自己的关系，下一步写今天可以做的事
     */
    public record Spread(String day, boolean sample, boolean eligible, List<TarotService.Card> cards, List<String> notes) {}
    /** theme、overview、love、work、step 来自本期主题；focus 是这个星座的相处提示 */
    public record Outlook(String start, String end, String sign, String theme, String overview, String focus, String love, String work, String step) {}

    private Spread spread(LocalDate day, String detail, boolean eligible, Lang lang) {
        var indexes = detail == null ? List.of(17, 6, 14) : Arrays.stream(detail.split(",")).map(Integer::parseInt).toList();
        var cards = indexes.stream().map(content.tarot(lang)::get).toList();
        return new Spread(day.toString(), detail == null, eligible, cards.stream().map(TarotService.Card::of).toList(),
                List.of(cards.get(0).watch(), cards.get(1).themes().get("SELF"), cards.get(2).act()));
    }

    @GetMapping("/tarot/spread")
    public Spread view(Viewer viewer, Lang lang) {
        var day = times.today();
        if (props.stage() < 4 || !viewer.loggedIn()) return spread(day, null, false, lang);
        // 当天抽过的一直能看，会员到期也不收回
        String detail = usage.get(viewer.subjectKey(), Unlocks.SPREAD_USAGE, day).detail();
        boolean eligible = detail != null || membership.access(viewer.userId()) != null || unlocks.credits(viewer.userId(), Item.SPREAD) > 0;
        return spread(day, detail, eligible, lang);
    }

    @PostMapping("/tarot/spread")
    @Transactional
    public Spread draw(Viewer viewer, Lang lang) {
        if (props.stage() < 4) throw ApiException.notFound("FEATURE_CLOSED", "三张牌阵尚未开放");
        long u = viewer.requireUser();
        membership.lock(u);
        var day = times.today();
        var key = viewer.subjectKey();
        // 当天已经抽过就原样返回，不再扣一次
        if (usage.get(key, Unlocks.SPREAD_USAGE, day).detail() == null && membership.access(u) == null
                && unlocks.take(u, Item.SPREAD) == null) throw Unlocks.locked();
        var detail = usage.once(key, Unlocks.SPREAD_USAGE, day, ignored -> {
            var pool = new ArrayList<Integer>();
            for (int i = 0; i < 22; i++) pool.add(i);
            var picks = new ArrayList<String>();
            for (int i = 0; i < 3; i++) {
                int at = Hashes.pick(key + "|three|" + day + "|" + i, pool.size());
                picks.add(pool.remove(at).toString());
            }
            return String.join(",", picks);
        });
        return spread(day, detail, true, lang);
    }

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
