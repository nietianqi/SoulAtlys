package com.soulatlys.ops;

import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Speed;
import com.soulatlys.common.Switches;
import com.soulatlys.community.Boards;
import com.soulatlys.community.CommunityAlertService;
import com.soulatlys.community.CommunityStats;
import com.soulatlys.community.CompanionService;
import com.soulatlys.community.ContentCheck;
import com.soulatlys.community.ModerationService;
import com.soulatlys.community.WaitingService;
import com.soulatlys.talk.NoShowService;
import com.soulatlys.talk.SafetyAlertService;
import com.soulatlys.visit.VisitCounts;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 运营后台的最小版本（PRD F12）：版主处理社区待审与举报，客服处理会谈和社区的危机提醒、缺席待核和陪伴者申请，
 * 两者都能看久等没人回应的帖子和社区指标。按角色授权，独立入口。
 * 首版未做：工单中心、内容编辑、服务者管理、经营设置和第二人复核。
 */
@RestController
@RequestMapping("/api/ops")
public class OpsController {

    public record Decision(String action, String reason) {}

    /** 处理原因只用固定的代码（自动检查的标记和举报原因），作者收到的通知按代码显示对应语言的文字 */
    static final Set<String> REASONS = Stream.concat(Arrays.stream(ContentCheck.Flag.values()).map(Enum::name), Boards.REPORT_REASONS.stream())
            .collect(Collectors.toUnmodifiableSet());

    public record Finding(NoShowService.Finding finding) {}

    public record Roles(boolean moderator, boolean support, boolean finance, boolean editor) {}

    public record Handled(SafetyAlertService.Result result, long lastId) {}

    public record CommunityHandled(CommunityAlertService.Result result) {}

    private final AppUserRepository users;
    private final ModerationService moderation;
    private final NoShowService noShows;
    private final SafetyAlertService alerts;
    private final CommunityAlertService communityAlerts;
    private final WaitingService waiting;
    private final CompanionService companions;
    private final CommunityStats stats;
    private final Features features;
    private final Switches switches;
    private final Speed speed;
    private final VisitCounts visits;

    public OpsController(AppUserRepository users, ModerationService moderation, NoShowService noShows, SafetyAlertService alerts,
                         CommunityAlertService communityAlerts, WaitingService waiting, CompanionService companions,
                         CommunityStats stats, Features features, Switches switches, Speed speed, VisitCounts visits) {
        this.users = users;
        this.moderation = moderation;
        this.noShows = noShows;
        this.alerts = alerts;
        this.communityAlerts = communityAlerts;
        this.waiting = waiting;
        this.companions = companions;
        this.stats = stats;
        this.features = features;
        this.switches = switches;
        this.speed = speed;
        this.visits = visits;
    }

    @GetMapping("/me")
    public Roles me(Viewer viewer) {
        long userId = viewer.requireUser();
        var u = users.findById(userId).orElseThrow(ApiException::unauthorized);
        var roles = new Roles(u.hasRole("MODERATOR"), u.hasRole("SUPPORT"), u.hasRole("FINANCE"), u.hasRole("EDITOR"));
        if (!roles.moderator() && !roles.support() && !roles.finance() && !roles.editor()) throw forbidden();
        return roles;
    }

    /** 接口耗时，最慢的 30 个。运营人员都能看 */
    @GetMapping("/speed")
    public List<Speed.Route> speed(Viewer viewer) {
        me(viewer);
        return speed.slowest(30);
    }

    /** 最近 28 天从哪里来、先看哪一页、有多少用了工具和注册，只有总数。运营人员都能看 */
    @GetMapping("/visits")
    public VisitCounts.Summary visits(Viewer viewer) {
        me(viewer);
        return visits.summary();
    }

    @GetMapping("/community")
    public ModerationService.Queue queue(Viewer viewer, @RequestParam(required = false) String lang) {
        features.requireCommunity();
        require(viewer, "MODERATOR");
        return moderation.queue(lang);
    }

    @PostMapping("/posts/{id}")
    public ResponseEntity<Void> post(Viewer viewer, @PathVariable long id, @RequestBody Decision d) {
        long actor = require(viewer, "MODERATOR");
        ModerationService.PostAction action;
        try {
            action = ModerationService.PostAction.valueOf(String.valueOf(d.action()));
        } catch (IllegalArgumentException e) {
            throw invalidAction();
        }
        boolean negative = action != ModerationService.PostAction.APPROVE && action != ModerationService.PostAction.RESTORE;
        moderation.decidePost(actor, id, action, reason(d, negative));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/revisions/{id}")
    public ResponseEntity<Void> revision(Viewer viewer, @PathVariable long id, @RequestBody Decision d) {
        long actor = require(viewer, "MODERATOR");
        boolean approve = choose(d, "APPROVE", "REJECT");
        moderation.decideRevision(actor, id, approve, reason(d, !approve));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/comments/{id}")
    public ResponseEntity<Void> comment(Viewer viewer, @PathVariable long id, @RequestBody Decision d) {
        long actor = require(viewer, "MODERATOR");
        boolean approve = choose(d, "APPROVE", "REMOVE");
        moderation.decideComment(actor, id, approve, reason(d, !approve));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reports/{id}")
    public ResponseEntity<Void> report(Viewer viewer, @PathVariable long id, @RequestBody Decision d) {
        long actor = require(viewer, "MODERATOR");
        ModerationService.ReportAction action;
        try {
            action = ModerationService.ReportAction.valueOf(String.valueOf(d.action()));
        } catch (IllegalArgumentException e) {
            throw invalidAction();
        }
        moderation.decideReport(actor, id, action, reason(d, action == ModerationService.ReportAction.UPHOLD));
        return ResponseEntity.noContent().build();
    }

    /** 会谈里出现危机信号、还没处理的。不含聊天内容 */
    @GetMapping("/alerts")
    public List<SafetyAlertService.Alert> alerts(Viewer viewer) {
        features.requireServices();
        require(viewer, "SUPPORT");
        return alerts.pending();
    }

    @PostMapping("/alerts/{code}")
    public ResponseEntity<Void> handled(Viewer viewer, @PathVariable String code, @RequestBody Handled h) {
        long actor = require(viewer, "SUPPORT");
        if (h.result() == null) throw invalidAction();
        alerts.handle(actor, code, h.result(), h.lastId());
        return ResponseEntity.noContent().build();
    }

    /** 社区里命中风险词、还没处理的帖子和评论。带原文，作者删掉的不带 */
    @GetMapping("/community/alerts")
    public List<CommunityAlertService.Alert> communityAlerts(Viewer viewer) {
        features.requireCommunity();
        require(viewer, "SUPPORT");
        return communityAlerts.pending();
    }

    @PostMapping("/community/alerts/{id}")
    public ResponseEntity<Void> communityHandled(Viewer viewer, @PathVariable long id, @RequestBody CommunityHandled h) {
        features.requireCommunity();
        long actor = require(viewer, "SUPPORT");
        if (h.result() == null) throw invalidAction();
        communityAlerts.handle(actor, id, h.result());
        return ResponseEntity.noContent().build();
    }

    /** 还没有人回应的求助帖和树洞，等得最久的在前。版主和客服都能看 */
    @GetMapping("/community/waiting")
    public List<WaitingService.Waiting> waiting(Viewer viewer, @RequestParam(required = false) String lang) {
        communityStaff(viewer);
        return waiting.list(lang);
    }

    /** 最近 28 天的社区指标，只有数字 */
    @GetMapping("/community/stats")
    public CommunityStats.Stats stats(Viewer viewer) {
        switches.requireCommunityStats();
        communityStaff(viewer);
        return stats.stats();
    }

    private void communityStaff(Viewer viewer) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        if (!users.findById(userId).map(u -> u.hasRole("MODERATOR") || u.hasRole("SUPPORT")).orElse(false)) throw forbidden();
    }

    @GetMapping("/companions")
    public List<CompanionService.Person> companions(Viewer viewer) {
        features.requireCommunity();
        switches.requireCompanions();
        require(viewer, "SUPPORT");
        return companions.people();
    }

    @PostMapping("/companions/{userId}")
    public ResponseEntity<Void> companion(Viewer viewer, @PathVariable long userId, @RequestBody Decision d) {
        features.requireCommunity();
        switches.requireCompanions();
        long actor = require(viewer, "SUPPORT");
        CompanionService.Decision decision;
        try {
            decision = CompanionService.Decision.valueOf(String.valueOf(d.action()));
        } catch (IllegalArgumentException e) {
            throw invalidAction();
        }
        companions.decide(actor, userId, decision, d.reason());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/no-shows")
    public List<NoShowService.Pending> noShows(Viewer viewer) {
        features.requireServices();
        require(viewer, "SUPPORT");
        return noShows.pending();
    }

    @PostMapping("/no-shows/{code}")
    public ResponseEntity<Void> resolve(Viewer viewer, @PathVariable String code, @RequestBody Finding f) {
        require(viewer, "SUPPORT");
        noShows.resolve(code, f.finding());
        return ResponseEntity.noContent().build();
    }

    private long require(Viewer viewer, String role) {
        long userId = viewer.requireUser();
        if (!users.findById(userId).map(u -> u.hasRole(role)).orElse(false)) throw forbidden();
        return userId;
    }

    private static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "没有权限");
    }

    /** 只接受两个动作之一，拼错的动作不会被当成驳回 */
    private static boolean choose(Decision d, String yes, String no) {
        if (yes.equals(d.action())) return true;
        if (no.equals(d.action())) return false;
        throw invalidAction();
    }

    /** 驳回、下架和支持举报必须选原因，原因会写进给作者的通知 */
    private static String reason(Decision d, boolean required) {
        if (d.reason() == null || d.reason().isBlank()) {
            if (required) throw ApiException.badRequest("REASON_REQUIRED", "请选择处理原因");
            return null;
        }
        if (!REASONS.contains(d.reason())) throw ApiException.badRequest("REASON_INVALID", "处理原因不在列表里");
        return d.reason();
    }

    private static ApiException invalidAction() {
        return ApiException.badRequest("ACTION_INVALID", "不支持的操作");
    }
}
