package com.soulatlys.plan;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.plan.PlanService.Brief;
import com.soulatlys.plan.PlanService.Feeling;
import com.soulatlys.plan.PlanService.Plan;
import com.soulatlys.plan.PlanService.State;
import com.soulatlys.safety.SafetyService;
import java.util.List;
import org.springframework.web.bind.annotation.*;

/** 七天计划。只处理本人的，不登录不能用 */
@RestController
@RequestMapping("/api/plans")
public class PlanController {

    public record StartRequest(String slug, Long attempt) {}

    // 写下的话不进日志
    public record MarkRequest(State state, Feeling feeling, String note) {
        @Override
        public String toString() {
            return "MarkRequest[" + state + "]";
        }
    }

    /** crisis 为 true 时，网页先显示求助资源 */
    public record Marked(Plan plan, boolean crisis) {}

    public record RemindRequest(Integer hour, boolean mail) {}

    public record RetestRequest(Integer days, boolean mail) {}

    private final PlanService plans;
    private final SafetyService safety;

    public PlanController(PlanService plans, SafetyService safety) {
        this.plans = plans;
        this.safety = safety;
    }

    @GetMapping
    public List<Brief> list(Viewer viewer, Lang lang) {
        return plans.list(viewer, lang);
    }

    @PostMapping
    public Plan start(Viewer viewer, @RequestBody StartRequest req, Lang lang) {
        return plans.start(viewer, req.slug(), req.attempt(), lang);
    }

    @GetMapping("/{id}")
    public Plan get(Viewer viewer, @PathVariable long id, Lang lang) {
        return plans.get(viewer, id, lang);
    }

    @PutMapping("/{id}/days/{day}")
    public Marked mark(Viewer viewer, @PathVariable long id, @PathVariable int day, @RequestBody MarkRequest req, Lang lang) {
        return new Marked(plans.mark(viewer, id, day, req.state(), req.feeling(), req.note(), lang), safety.crisis(req.note()));
    }

    @PutMapping("/{id}/reminder")
    public Plan remind(Viewer viewer, @PathVariable long id, @RequestBody RemindRequest req, Lang lang) {
        return plans.remind(viewer, id, req.hour(), req.mail(), lang);
    }

    @PutMapping("/{id}/retest")
    public Plan retest(Viewer viewer, @PathVariable long id, @RequestBody RetestRequest req, Lang lang) {
        return plans.retest(viewer, id, req.days(), req.mail(), lang);
    }

    @DeleteMapping("/{id}")
    public void delete(Viewer viewer, @PathVariable long id) {
        plans.delete(viewer, id);
    }
}
