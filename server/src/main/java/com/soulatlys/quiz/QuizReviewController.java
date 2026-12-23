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

    private final AppUserRepository users;
    private final QuizReviews reviews;

    public QuizReviewController(AppUserRepository users, QuizReviews reviews) {
        this.users = users;
        this.reviews = reviews;
    }

    @GetMapping
    public Overview list(Viewer viewer, Lang lang) {
        editor(viewer);
        return reviews.overview(lang);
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
