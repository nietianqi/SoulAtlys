package com.soulatlys.divination;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.content.Content.ModeText;
import com.soulatlys.content.Content.PairText;
import com.soulatlys.content.Content.ZodiacSignDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.divination.ProfileController.Sign;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizService.Recommendation;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 星座配对（PRD F04 第二批·缘分类）。只收两个星座，不收集对方的生日或其他信息；不限次，不保存。
 * 文案按两个星座的元素和模式组合给出，不打分，不推测对方的想法。关系只影响推荐哪套测评。
 */
@RestController
@RequestMapping("/api/match")
public class MatchController {

    /** 一方的星座、元素、模式和沟通方式（取自十二星座档案） */
    public record Side(Sign sign, String element, String elementName, String mode, String modeName, String communication) {}

    public record MatchView(Side me, Side other, PairText pair, ModeText mode, String relation, Recommendation recommendation) {}

    /** 关系对应提问主题，用来推荐相关测评；家人暂无对应主题，推荐当前开放的第一套 */
    private static final Map<String, String> RELATION_THEMES = Map.of("LOVE", "LOVE", "FRIEND", "PEOPLE", "WORK", "WORK", "FAMILY", "");

    private final ContentService content;
    private final QuizService quizzes;
    private final Features features;

    public MatchController(ContentService content, QuizService quizzes, Features features) {
        this.content = content;
        this.quizzes = quizzes;
        this.features = features;
    }

    @GetMapping
    public MatchView match(@RequestParam String me, @RequestParam String other, @RequestParam(required = false) String relation, Lang lang) {
        features.requireDivinationBatch2();
        if (relation != null && !RELATION_THEMES.containsKey(relation)) {
            throw ApiException.badRequest("RELATION_INVALID", "关系只能是 LOVE、FRIEND、WORK 或 FAMILY");
        }
        Side a = side(me, lang);
        Side b = side(other, lang);
        PairText pair = content.match(lang).pairs().get(ContentService.pairKey(a.element(), b.element()));
        String theme = relation == null || RELATION_THEMES.get(relation).isEmpty() ? null : RELATION_THEMES.get(relation);
        ModeText mode = content.match(lang).modePairs().get(ContentService.modeKey(a.mode(), b.mode()));
        return new MatchView(a, b, pair, mode, relation, quizzes.recommend(theme, lang));
    }

    private Side side(String code, Lang lang) {
        ZodiacSignDef z = content.sign(code, lang).orElseThrow(() -> ApiException.notFound("SIGN_NOT_FOUND", "没有这个星座"));
        String element = ContentService.SIGN_ELEMENTS.get(z.code());
        String mode = ContentService.SIGN_MODES.get(z.code());
        var names = content.match(lang);
        return new Side(Sign.of(z), element, names.elements().get(element), mode, names.modes().get(mode), z.profile().communication());
    }
}
