package com.soulatlys.matter;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.content.Lang;
import com.soulatlys.matter.MatterService.Brief;
import com.soulatlys.matter.MatterService.Draw;
import com.soulatlys.matter.MatterService.Matter;
import com.soulatlys.matter.MatterService.Outcome;
import com.soulatlys.matter.MatterService.Scene;
import java.util.List;
import org.springframework.web.bind.annotation.*;

/** 问一件事。抽牌不用登录，保存和回看后续要登录 */
@RestController
@RequestMapping("/api/matters")
public class MatterController {

    static final int MAX_TEXT = 200;

    public record DrawRequest(String key, Scene scene) {}

    // 写下的话不进日志：请求对象打印出来只有编号
    public record SaveRequest(String key, Scene scene, String question, Integer askIn, Boolean mail) {
        @Override
        public String toString() {
            return "SaveRequest[" + key + "]";
        }
    }

    public record AnswerRequest(int rev, Outcome outcome, String note, Integer askIn, Boolean mail) {
        @Override
        public String toString() {
            return "AnswerRequest[" + rev + ", " + outcome + "]";
        }
    }

    public record AskRequest(Integer askIn, Boolean mail) {}

    public record AgainRequest(int rev) {}

    /** crisis 为 true 时，网页先显示求助资源 */
    public record Saved(Matter matter, boolean crisis) {}

    private final MatterService matters;

    public MatterController(MatterService matters) {
        this.matters = matters;
    }

    @PostMapping("/draw")
    public Draw draw(Lang lang, @RequestBody DrawRequest req) {
        return matters.preview(req.key(), scene(req.scene()), lang);
    }

    @PostMapping
    public Saved save(Viewer viewer, Lang lang, @RequestBody SaveRequest req) {
        String question = text(req.question());
        var matter = matters.save(viewer.requireUser(), req.key(), scene(req.scene()), question, req.askIn(), Boolean.TRUE.equals(req.mail()), lang);
        return new Saved(matter, matter.crisis());
    }

    @GetMapping
    public List<Brief> list(Viewer viewer) {
        return matters.list(viewer.requireUser());
    }

    @GetMapping("/{id}")
    public Matter get(Viewer viewer, Lang lang, @PathVariable long id) {
        return matters.get(viewer.requireUser(), id, lang);
    }

    @PostMapping("/{id}/answers")
    public Saved answer(Viewer viewer, Lang lang, @PathVariable long id, @RequestBody AnswerRequest req) {
        if (req.outcome() == null) throw ApiException.badRequest("OUTCOME_INVALID", "请选择后来怎么样了");
        String note = text(req.note());
        var matter = matters.answer(viewer.requireUser(), id, req.rev(), req.outcome(), note, req.askIn(), Boolean.TRUE.equals(req.mail()), lang);
        return new Saved(matter, matter.crisis());
    }

    @PostMapping("/{id}/draw")
    public Matter again(Viewer viewer, Lang lang, @PathVariable long id, @RequestBody AgainRequest req) {
        return matters.drawAgain(viewer.requireUser(), id, req.rev(), lang);
    }

    @PutMapping("/{id}/ask")
    public Matter ask(Viewer viewer, Lang lang, @PathVariable long id, @RequestBody AskRequest req) {
        return matters.ask(viewer.requireUser(), id, req.askIn(), Boolean.TRUE.equals(req.mail()), lang);
    }

    @DeleteMapping("/{id}")
    public void delete(Viewer viewer, @PathVariable long id) {
        matters.delete(viewer.requireUser(), id);
    }

    private static Scene scene(Scene scene) {
        if (scene == null) throw ApiException.badRequest("SCENE_INVALID", "请选择是哪方面的事");
        return scene;
    }

    private static String text(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String text = raw.strip();
        if (text.length() > MAX_TEXT) throw ApiException.badRequest("TEXT_TOO_LONG", "最多写 200 字");
        return text;
    }
}
