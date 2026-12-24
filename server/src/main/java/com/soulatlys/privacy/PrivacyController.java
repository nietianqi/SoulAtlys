package com.soulatlys.privacy;

import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.pair.PairService;
import com.soulatlys.quiz.QuizStudy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 隐私中心（PRD F13）。除凭工单查询外都要登录，只处理本人的数据。 */
@RestController
public class PrivacyController {

    public record CodeRequest(@NotBlank @Size(max = 10) String code) {}

    public record ExportRequest(@NotBlank String reauth, List<String> scopes, LocalDate from, LocalDate to) {}

    public record CloseRequest(@NotBlank String reauth) {}

    public record LookupRequest(@NotBlank @Size(max = 20) String ticket, @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 10) String code) {}

    public record Processing(String ticket, String openItems, String createdAt) {}

    /** 本人给过的授权。留给服务者的话在 Summary 里 */
    public record Permits(List<QuizStudy.Agreed> study, List<PairService.Agreed> pairs) {}

    private final PrivacyService privacy;
    private final QuizStudy study;
    private final PairService pairs;
    private final AppUserRepository users;
    private final Membership membership;
    private final com.soulatlys.unlock.UnlockOrders unlocks;

    public PrivacyController(PrivacyService privacy, AppUserRepository users, Membership membership, com.soulatlys.unlock.UnlockOrders unlocks,
                             QuizStudy study, PairService pairs) {
        this.study = study;
        this.pairs = pairs;
        this.unlocks = unlocks;
        this.privacy = privacy;
        this.users = users;
        this.membership = membership;
    }

    @GetMapping("/api/privacy")
    public PrivacyService.Summary summary(Viewer viewer) {
        return privacy.summary(viewer.requireUser());
    }

    /** 「我的授权」：在这里能看到全部，也能逐条撤回（用各自的接口），不用再去找当初同意的那一页 */
    @GetMapping("/api/privacy/permits")
    public Permits permits(Viewer viewer, Lang lang) {
        return new Permits(study.mine(viewer, lang), pairs.agreed(viewer));
    }

    @DeleteMapping("/api/privacy/data/{category}")
    public Map<String, Long> clear(Viewer viewer, @PathVariable String category) {
        return Map.of("deleted", privacy.clear(viewer.requireUser(), category));
    }

    @PostMapping("/api/privacy/reauth/start")
    public Map<String, String> startReauth(Viewer viewer) {
        String dev = privacy.startReauth(viewer.requireUser());
        return dev == null ? Map.of() : Map.of("devCode", dev);
    }

    @PostMapping("/api/privacy/reauth")
    public PrivacyService.Reauth reauth(Viewer viewer, @Valid @RequestBody CodeRequest req) {
        return privacy.reauth(viewer.requireUser(), req.code());
    }

    @PostMapping("/api/privacy/exports")
    public PrivacyService.ExportDto createExport(Viewer viewer, @Valid @RequestBody ExportRequest req) {
        return privacy.createExport(viewer.requireUser(), req.reauth(), req.scopes(), req.from(), req.to());
    }

    /** 下载导出文件：必须是本人、且在有效期内，别人拿到链接也打不开 */
    @GetMapping("/api/privacy/exports/{code}")
    public ResponseEntity<byte[]> download(Viewer viewer, @PathVariable String code) {
        var file = privacy.download(viewer.requireUser(), code);
        return ResponseEntity.ok()
                .contentType(new MediaType("application", "json", java.nio.charset.StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.filename()).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(file.body());
    }

    @GetMapping("/api/privacy/closure")
    public PrivacyService.ClosurePreview preview(Viewer viewer) {
        return privacy.preview(viewer.requireUser());
    }

    @PostMapping("/api/privacy/closure")
    public PrivacyService.Closed close(Viewer viewer, @Valid @RequestBody CloseRequest req) {
        long userId = viewer.requireUser();
        // 先确认本人再动外部订单：结束未付款的结账页，避免注销后仍能付款却无从核对。Stripe 调用不放在注销事务和行锁里
        privacy.verifyReauth(userId, req.reauth());
        membership.releaseCheckout(userId);
        unlocks.release(userId);
        return privacy.close(userId, req.reauth());
    }

    /** 凭工单号和原邮箱查询注销进度；验证码先用登录的发码接口发到原邮箱 */
    @PostMapping("/api/privacy/closure/lookup")
    public PrivacyService.TicketStatus lookup(@Valid @RequestBody LookupRequest req) {
        return privacy.lookup(req.ticket(), req.email(), req.code());
    }

    // ---------- 客服 ----------

    @GetMapping("/api/ops/closures")
    public List<Processing> processing(Viewer viewer) {
        support(viewer);
        return privacy.processing().stream().map(r -> new Processing(r.ticket(), r.openItems(), Times.iso(r.createdAt()))).toList();
    }

    @PostMapping("/api/ops/closures/{ticket}/done")
    public ResponseEntity<Void> finish(Viewer viewer, @PathVariable String ticket) {
        privacy.finish(ticket, support(viewer));
        return ResponseEntity.noContent().build();
    }

    private long support(Viewer viewer) {
        long userId = viewer.requireUser();
        if (!users.findById(userId).map(u -> u.hasRole("SUPPORT")).orElse(false)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "没有权限");
        }
        return userId;
    }
}
