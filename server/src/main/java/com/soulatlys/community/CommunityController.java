package com.soulatlys.community;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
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

/** 社区（PRD F07）。浏览免登录，发帖、评论、收藏、关注、举报需登录。 */
@RestController
@RequestMapping("/api/community")
public class CommunityController {

    public record ReportRequest(@NotNull String targetType, long targetId, @NotNull String reason, String note) {}

    public record ReactionRequest(@NotNull String kind) {}

    public record CareRequest(@NotNull String care) {}

    public record FollowUpRequest(@NotNull String body) {}

    private final CommunityService community;

    public CommunityController(CommunityService community) {
        this.community = community;
    }

    @GetMapping("/meta")
    public CommunityService.Meta meta() {
        return community.meta();
    }

    @GetMapping("/profile")
    public ResponseEntity<CommunityService.Profile> profile(Viewer viewer) {
        var p = community.profile(viewer);
        return p == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(p);
    }

    @PutMapping("/profile")
    public CommunityService.Profile saveProfile(Viewer viewer, @RequestBody CommunityService.Profile req) {
        return community.saveProfile(viewer, req);
    }

    @GetMapping("/posts")
    public List<CommunityService.PostCard> list(Viewer viewer, @RequestParam(defaultValue = "recommended") String tab,
                                                @RequestParam(required = false) String board, @RequestParam(required = false) String lang,
                                                @RequestParam(required = false) String tag, @RequestParam(required = false) String mood,
                                                @RequestParam(required = false) String topic, @RequestParam(defaultValue = "0") int page, Lang uiLang) {
        return community.list(viewer, tab, board, lang, tag, mood, topic, page, uiLang);
    }

    @GetMapping("/posts/{id}")
    public CommunityService.PostView detail(Viewer viewer, @PathVariable long id, Lang lang) {
        return community.detail(viewer, id, lang);
    }

    @GetMapping("/card")
    public CommunityService.CardView card(Viewer viewer, CommunityService.NewCard card, Lang lang) {
        return community.previewCard(viewer, card, lang);
    }

    @PostMapping("/posts")
    public CommunityService.Created create(Viewer viewer, @RequestBody CommunityService.NewPost req, Lang lang) {
        return community.create(viewer, req, lang);
    }

    @PutMapping("/posts/{id}")
    public CommunityService.Created edit(Viewer viewer, @PathVariable long id, @RequestBody CommunityService.Edit req) {
        return community.edit(viewer, id, req);
    }

    @DeleteMapping("/posts/{id}")
    public ResponseEntity<Void> delete(Viewer viewer, @PathVariable long id) {
        community.delete(viewer, id);
        return ResponseEntity.noContent().build();
    }

    /** 作者设置：隐藏共鸣数字、树洞的回应方式 */
    @PutMapping("/posts/{id}/settings")
    public ResponseEntity<Void> settings(Viewer viewer, @PathVariable long id, @RequestBody CommunityService.Settings req) {
        community.settings(viewer, id, req);
        return ResponseEntity.noContent().build();
    }

    /** 作者说现在怎么样：仍想听听、已得到帮助、暂停回应 */
    @PutMapping("/posts/{id}/care")
    public ResponseEntity<Void> care(Viewer viewer, @PathVariable long id, @RequestBody CareRequest req) {
        community.care(viewer, id, req.care());
        return ResponseEntity.noContent().build();
    }

    /** 后来怎么样了 */
    @PostMapping("/posts/{id}/follow-ups")
    public CommunityService.CommentView followUp(Viewer viewer, @PathVariable long id, @RequestBody FollowUpRequest req) {
        return community.followUp(viewer, id, req.body());
    }

    /** 共鸣：选一种或改选 */
    @PutMapping("/posts/{id}/reaction")
    public CommunityService.Reactions react(Viewer viewer, @PathVariable long id, @RequestBody ReactionRequest req) {
        return community.react(viewer, id, req.kind());
    }

    /** 撤回共鸣 */
    @DeleteMapping("/posts/{id}/reaction")
    public CommunityService.Reactions unreact(Viewer viewer, @PathVariable long id) {
        return community.react(viewer, id, null);
    }

    @PutMapping("/comments/{id}/helpful")
    public ResponseEntity<Void> helpful(Viewer viewer, @PathVariable long id) {
        community.helpful(viewer, id, true);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/comments/{id}/helpful")
    public ResponseEntity<Void> unhelpful(Viewer viewer, @PathVariable long id) {
        community.helpful(viewer, id, false);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/posts/{id}/comments")
    public CommunityService.CommentView comment(Viewer viewer, @PathVariable long id, @RequestBody CommunityService.NewComment req) {
        return community.comment(viewer, id, req);
    }

    @DeleteMapping("/comments/{id}")
    public ResponseEntity<Void> deleteComment(Viewer viewer, @PathVariable long id) {
        community.deleteComment(viewer, id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/posts/{id}/bookmark")
    public ResponseEntity<Void> bookmark(Viewer viewer, @PathVariable long id) {
        community.bookmark(viewer, id, true);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/posts/{id}/bookmark")
    public ResponseEntity<Void> unbookmark(Viewer viewer, @PathVariable long id) {
        community.bookmark(viewer, id, false);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/bookmarks")
    public List<CommunityService.PostCard> bookmarks(Viewer viewer) {
        return community.bookmarks(viewer);
    }

    @GetMapping("/mine")
    public List<CommunityService.MyPost> mine(Viewer viewer) {
        return community.mine(viewer);
    }

    @PutMapping("/follow/{nickname}")
    public ResponseEntity<Void> follow(Viewer viewer, @PathVariable String nickname) {
        community.follow(viewer, nickname, true);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/follow/{nickname}")
    public ResponseEntity<Void> unfollow(Viewer viewer, @PathVariable String nickname) {
        community.follow(viewer, nickname, false);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/blocks")
    public List<String> blocks(Viewer viewer) {
        return community.blocked(viewer);
    }

    @PutMapping("/blocks/{nickname}")
    public ResponseEntity<Void> block(Viewer viewer, @PathVariable String nickname) {
        community.block(viewer, nickname, true);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/blocks/{nickname}")
    public ResponseEntity<Void> unblock(Viewer viewer, @PathVariable String nickname) {
        community.block(viewer, nickname, false);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reports")
    public CommunityService.ReportResult report(Viewer viewer, @RequestBody ReportRequest req) {
        return community.report(viewer, req.targetType(), req.targetId(), req.reason(), req.note());
    }
}
