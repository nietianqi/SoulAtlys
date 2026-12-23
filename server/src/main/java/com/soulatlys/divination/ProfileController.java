package com.soulatlys.divination;

import com.soulatlys.common.ApiException;
import com.soulatlys.content.Content.Detail;
import com.soulatlys.content.Content.Profile;
import com.soulatlys.content.Content.ZodiacSignDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizService.Recommendation;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 十二星座和生命灵数（PRD F04）。不限次，不保存任何输入：
 * 星座由前端按日期表从月日对应；生命灵数在设备上用生日算出，这里只收到算好的数字，收不到生日。
 */
@RestController
@RequestMapping("/api")
public class ProfileController {

    public record Sign(String code, String name, String nameEn, String glyph, String from, String to) {
        static Sign of(ZodiacSignDef z) {
            return new Sign(z.code(), z.name(), z.nameEn(), z.glyph(), z.from(), z.to());
        }
    }

    /** 星座的基本资料：元素、模式和守护星的名称 */
    public record Facts(String element, String mode, String ruler) {}

    public record SignProfile(Sign sign, Facts facts, Profile profile, Detail detail, Recommendation recommendation) {}

    public record LifePathProfile(int number, String title, Profile profile, Detail detail, Recommendation recommendation) {}

    private final ContentService content;
    private final QuizService quizzes;

    public ProfileController(ContentService content, QuizService quizzes) {
        this.content = content;
        this.quizzes = quizzes;
    }

    /** 12 个星座和固定日期表 */
    @GetMapping("/zodiac")
    public List<Sign> signs(Lang lang) {
        return content.zodiac(lang).stream().map(Sign::of).toList();
    }

    @GetMapping("/zodiac/{code}")
    public SignProfile sign(@PathVariable String code, Lang lang) {
        ZodiacSignDef z = content.sign(code, lang).orElseThrow(() -> ApiException.notFound("SIGN_NOT_FOUND", "没有这个星座"));
        var names = content.match(lang);
        var facts = new Facts(names.elements().get(ContentService.SIGN_ELEMENTS.get(z.code())),
                names.modes().get(ContentService.SIGN_MODES.get(z.code())), z.ruler());
        return new SignProfile(Sign.of(z), facts, z.profile(), z.detail(), quizzes.recommend(null, lang));
    }

    @GetMapping("/numerology/{number}")
    public LifePathProfile lifePath(@PathVariable int number, Lang lang) {
        var n = content.lifePath(number, lang).orElseThrow(() -> ApiException.notFound("NUMBER_NOT_FOUND", "生命灵数只有 1–9、11、22、33"));
        return new LifePathProfile(n.number(), n.title(), n.profile(), n.detail(), quizzes.recommend(null, lang));
    }
}
