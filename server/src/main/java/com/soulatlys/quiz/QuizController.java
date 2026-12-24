package com.soulatlys.quiz;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService.Detail;
import com.soulatlys.quiz.QuizService.History;
import com.soulatlys.quiz.QuizService.Recommendation;
import com.soulatlys.quiz.QuizService.Result;
import com.soulatlys.quiz.QuizService.Summary;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class QuizController {

    public record SubmitRequest(@NotNull List<Integer> answers, String version, java.util.UUID attemptKey) {}

    public record FeedbackRequest(@NotBlank String value, String reason, @NotNull Long version) {}

    private final QuizService quizzes;
    private final QuizReport reports;
    private final QuizStudy study;

    public QuizController(QuizService quizzes, QuizReport reports, QuizStudy study) {
        this.quizzes = quizzes;
        this.reports = reports;
        this.study = study;
    }

    public record RecommendResponse(Recommendation recommendation) {}

    /** 占卜结果页的“做一个相关测评”。没有开放的测评时 recommendation 为 null */
    @GetMapping("/quiz-recommendation")
    public RecommendResponse recommend(@RequestParam(required = false) String theme, Lang lang) {
        return new RecommendResponse(quizzes.recommend(theme, lang));
    }

    @GetMapping("/quizzes")
    public List<Summary> list(Lang lang) {
        return quizzes.list(lang);
    }

    @GetMapping("/quizzes/{slug}")
    public Detail detail(@PathVariable String slug, Viewer viewer, Lang lang) {
        return quizzes.detail(slug, viewer, lang);
    }

    /** 每种结果的一般说明，分享出去的链接指向它。不涉及任何人的作答 */
    @GetMapping("/quizzes/{slug}/outcomes")
    public QuizService.Outcomes outcomes(@PathVariable String slug, Lang lang) {
        return quizzes.outcomes(slug, lang);
    }

    @PostMapping("/quizzes/{slug}/attempts")
    public Result submit(@PathVariable String slug, Viewer viewer, Lang lang, @Valid @RequestBody SubmitRequest req) {
        return quizzes.submit(slug, viewer, req.answers(), req.version(), lang, req.attemptKey());
    }

    @GetMapping("/quizzes/{slug}/attempts")
    public History history(@PathVariable String slug, Viewer viewer, Lang lang) {
        return quizzes.history(slug, viewer, lang);
    }

    /** 深度报告（M4）：会员、单次付费或看广告后可看。不指定哪一次时取最近一次 */
    @GetMapping("/quizzes/{slug}/report")
    public QuizReport.Report report(@PathVariable String slug, Viewer viewer, Lang lang, @RequestParam(required = false) Long attempt) {
        return reports.report(slug, attempt, viewer, lang);
    }

    /** 深度报告的样例，用虚构的答案生成，只给开头一部分。解锁前先看看值不值 */
    @GetMapping("/quizzes/{slug}/report-sample")
    public QuizReport.Report sample(@PathVariable String slug, Lang lang) {
        return reports.sample(slug, lang);
    }

    /** 一次浏览里最多做完全部测评，给一点余量 */
    public record ClaimRequest(@NotNull @jakarta.validation.constraints.Size(max = 40) List<QuizService.@NotNull GuestAttempt> items) {}

    public record ClaimResponse(List<QuizService.Claimed> claimed) {}

    /** 登录后，把这次浏览里以游客身份做完的结果存进账号 */
    @PostMapping("/quiz-attempts/claim")
    public ClaimResponse claim(Viewer viewer, @Valid @RequestBody ClaimRequest req) {
        return new ClaimResponse(quizzes.claim(viewer, req.items()));
    }

    /** 我的画像：每套测评最近一次的结果，按方向放好 */
    @GetMapping("/portrait")
    public QuizService.Portrait portrait(Viewer viewer, Lang lang) {
        return quizzes.portrait(viewer, lang);
    }

    @GetMapping("/quiz-attempts/{id}")
    public Result attempt(@PathVariable long id, Viewer viewer, Lang lang) {
        return quizzes.attempt(id, viewer, lang);
    }

    @PutMapping("/quiz-attempts/{id}/feedback")
    public QuizService.Feedback feedback(@PathVariable long id, Viewer viewer, @Valid @RequestBody FeedbackRequest req) {
        return quizzes.feedback(id, viewer, req.value(), req.reason(), req.version());
    }

    /** 同意或撤回：把这次作答计入在日适应报告的汇总。只有登录用户自己能选 */
    @PutMapping("/quiz-attempts/{id}/study")
    public QuizStudy.Agreement study(@PathVariable long id, Viewer viewer, Lang lang, @RequestBody QuizStudy.Agreement req) {
        return study.agree(id, viewer, req.agree(), lang);
    }

    @DeleteMapping("/quiz-attempts/{id}")
    public ResponseEntity<Void> delete(@PathVariable long id, Viewer viewer) {
        quizzes.delete(id, viewer);
        return ResponseEntity.noContent().build();
    }
}
