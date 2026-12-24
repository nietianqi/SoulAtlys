package com.soulatlys.pair;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Content.PairQuestion;
import com.soulatlys.content.Lang;
import com.soulatlys.pair.PairService.Brief;
import com.soulatlys.pair.PairService.Invite;
import com.soulatlys.pair.PairService.Pair;
import com.soulatlys.pair.PairService.Relation;
import java.util.List;
import org.springframework.web.bind.annotation.*;

/** 双人关系测评。题目谁都能看，作答和结果要登录，只处理本人参加的 */
@RestController
@RequestMapping("/api/pairs")
public class PairController {

    // 称呼和答案不进日志
    public record CreateRequest(Relation relation, String name, List<Integer> answers) {
        @Override
        public String toString() {
            return "CreateRequest[" + relation + "]";
        }
    }

    public record JoinRequest(String name, List<Integer> answers, boolean agree) {
        @Override
        public String toString() {
            return "JoinRequest[]";
        }
    }

    public record ConsentRequest(boolean agree) {}

    /** reviewed：有真人复核，搜索引擎可以收录。和其他测评一样，开发环境没有复核也开放，但不算 */
    public record OpenResponse(boolean open, boolean reviewed) {}

    private final PairService pairs;

    public PairController(PairService pairs) {
        this.pairs = pairs;
    }

    /** 现在能不能发起。没有复核或临时下线时，入口不显示 */
    @GetMapping("/open")
    public OpenResponse open(Lang lang) {
        return new OpenResponse(pairs.open(lang), pairs.reviewed(lang));
    }

    @GetMapping("/questions")
    public List<PairQuestion> questions(Lang lang) {
        return pairs.questions(lang);
    }

    @GetMapping
    public List<Brief> list(Viewer viewer) {
        return pairs.list(viewer);
    }

    @PostMapping
    public Pair create(Viewer viewer, @RequestBody CreateRequest req, Lang lang) {
        return pairs.create(viewer, req.relation(), req.name(), req.answers(), lang);
    }

    @GetMapping("/invite/{code}")
    public Invite invite(Viewer viewer, @PathVariable String code, Lang lang) {
        return pairs.invite(viewer, code, lang);
    }

    @PostMapping("/invite/{code}")
    public Pair join(Viewer viewer, @PathVariable String code, @RequestBody JoinRequest req, Lang lang) {
        return pairs.join(viewer, code, req.name(), req.answers(), req.agree(), lang);
    }

    @GetMapping("/{id}")
    public Pair get(Viewer viewer, @PathVariable long id, Lang lang) {
        return pairs.get(viewer, id, lang);
    }

    @PostMapping("/{id}/invite")
    public Pair renew(Viewer viewer, @PathVariable long id, Lang lang) {
        return pairs.renew(viewer, id, lang);
    }

    @PutMapping("/{id}/consent")
    public Pair consent(Viewer viewer, @PathVariable long id, @RequestBody ConsentRequest req, Lang lang) {
        return pairs.consent(viewer, id, req.agree(), lang);
    }

    @DeleteMapping("/{id}")
    public void delete(Viewer viewer, @PathVariable long id) {
        pairs.delete(viewer, id);
    }
}
