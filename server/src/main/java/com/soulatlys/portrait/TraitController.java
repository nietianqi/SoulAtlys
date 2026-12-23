package com.soulatlys.portrait;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.portrait.TraitService.Traits;
import com.soulatlys.safety.SafetyService;
import org.springframework.web.bind.annotation.*;

/** 画像里的特点。只处理本人的 */
@RestController
@RequestMapping("/api/portrait")
public class TraitController {

    // 写下的话不进日志
    public record TraitRequest(String id, boolean hidden, String words) {
        @Override
        public String toString() {
            return "TraitRequest[" + id + "]";
        }
    }

    public record GoalRequest(String text) {
        @Override
        public String toString() {
            return "GoalRequest[]";
        }
    }

    /** crisis 为 true 时，网页先显示求助资源 */
    public record Changed(Traits traits, boolean crisis) {}

    private final TraitService traits;
    private final SafetyService safety;

    public TraitController(TraitService traits, SafetyService safety) {
        this.traits = traits;
        this.safety = safety;
    }

    @GetMapping("/traits")
    public Traits get(Viewer viewer, Lang lang) {
        return traits.get(viewer, lang);
    }

    @PutMapping("/traits")
    public Changed change(Viewer viewer, @RequestBody TraitRequest req, Lang lang) {
        return new Changed(traits.change(viewer, req.id(), req.hidden(), req.words(), lang), safety.crisis(req.words()));
    }

    @PutMapping("/goal")
    public Changed goal(Viewer viewer, @RequestBody GoalRequest req, Lang lang) {
        return new Changed(traits.goal(viewer, req.text(), lang), safety.crisis(req.text()));
    }
}
