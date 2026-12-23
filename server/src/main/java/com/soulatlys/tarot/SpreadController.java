package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.tarot.SpreadService.Archive;
import com.soulatlys.tarot.SpreadService.Brief;
import com.soulatlys.tarot.SpreadService.Past;
import com.soulatlys.tarot.SpreadService.View;
import java.util.List;
import org.springframework.web.bind.annotation.*;

/** 塔罗牌阵。示例不用登录，抽自己的要登录并且有会员或解锁次数 */
@RestController
@RequestMapping("/api/tarot")
public class SpreadController {

    // 写下的问题不进日志
    public record DrawRequest(String deck, boolean reversals, String question) {
        @Override
        public String toString() {
            return "DrawRequest[" + deck + ", " + reversals + "]";
        }
    }

    private final SpreadService spreads;

    public SpreadController(SpreadService spreads) {
        this.spreads = spreads;
    }

    @GetMapping("/spreads")
    public List<Brief> list(Viewer viewer, Lang lang) {
        return spreads.list(viewer, lang);
    }

    @GetMapping("/spreads/{code}")
    public View view(Viewer viewer, @PathVariable String code, Lang lang) {
        return spreads.view(viewer, code, lang);
    }

    @PostMapping("/spreads/{code}")
    public View draw(Viewer viewer, @PathVariable String code, @RequestBody DrawRequest req, Lang lang) {
        return spreads.draw(viewer, code, req.deck(), req.reversals(), req.question(), lang);
    }

    @GetMapping("/draws")
    public List<Past> history(Viewer viewer, Lang lang) {
        return spreads.history(viewer, lang);
    }

    @GetMapping("/draws/{id}")
    public View past(Viewer viewer, @PathVariable long id, Lang lang) {
        return spreads.past(viewer, id, lang);
    }

    @DeleteMapping("/draws/{id}")
    public void delete(Viewer viewer, @PathVariable long id) {
        spreads.delete(viewer, id);
    }

    @GetMapping("/archive")
    public Archive archive(Viewer viewer, @RequestParam(defaultValue = "30") int days, Lang lang) {
        return spreads.archive(viewer, days, lang);
    }
}
