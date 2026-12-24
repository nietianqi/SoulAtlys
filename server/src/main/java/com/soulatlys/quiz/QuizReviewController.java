package com.soulatlys.quiz;

import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizReviews.Overview;
import com.soulatlys.quiz.QuizReviews.Request;
import com.soulatlys.quiz.QuizReviews.Sheet;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** 运营后台的测评复核和发布。只有内容编辑（EDITOR）能用；复核人不需要账号，由内容编辑登记 */
@RestController
@RequestMapping("/api/ops/quizzes")
public class QuizReviewController {

    public record PauseRequest(boolean paused) {}

    /** note 写明改了哪些错别字 */
    public record MinorRequest(String lang, String note) {}

    private final AppUserRepository users;
    private final QuizReviews reviews;
    private final QuizStudy study;

    public QuizReviewController(AppUserRepository users, QuizReviews reviews, QuizStudy study) {
        this.users = users;
        this.reviews = reviews;
        this.study = study;
    }

    @GetMapping
    public Overview list(Viewer viewer, Lang lang) {
        editor(viewer);
        return reviews.overview(lang);
    }

    /** 适应报告的汇总：同意的人数和平均值，人数不够的不显示平均值 */
    @GetMapping("/study")
    public QuizStudy.Summary study(Viewer viewer, Lang lang) {
        editor(viewer);
        return study.summary(lang);
    }

    /** 给复核人看的全部正文，没开放的也能看 */
    @GetMapping("/{slug}")
    public Sheet sheet(Viewer viewer, @PathVariable String slug, Lang lang) {
        editor(viewer);
        return reviews.sheet(slug, lang);
    }

    @PostMapping("/{slug}/reviews")
    public Overview record(Viewer viewer, @PathVariable String slug, @RequestBody Request req, Lang lang) {
        reviews.record(editor(viewer), slug, req);
        return reviews.overview(lang);
    }

    /** 复核之后只改了错别字，确认后恢复开放 */
    @PostMapping("/{slug}/minor")
    public Overview minor(Viewer viewer, @PathVariable String slug, @RequestBody MinorRequest req, Lang lang) {
        long actor = editor(viewer);
        reviews.minor(actor, slug, Lang.fromTag(req.lang()).orElseThrow(() -> ApiException.badRequest("REVIEW_LANGS_REQUIRED", "请选择复核人看过的语言")), req.note());
        return reviews.overview(lang);
    }

    @PutMapping("/{slug}/paused")
    public Overview pause(Viewer viewer, @PathVariable String slug, @RequestBody PauseRequest req, Lang lang) {
        reviews.pause(editor(viewer), slug, req.paused());
        return reviews.overview(lang);
    }

    private long editor(Viewer viewer) {
        long u = viewer.requireUser();
        if (!users.findById(u).map(x -> x.hasRole("EDITOR")).orElse(false)) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "没有权限");
        return u;
    }
}
