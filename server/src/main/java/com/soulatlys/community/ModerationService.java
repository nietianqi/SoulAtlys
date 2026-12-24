package com.soulatlys.community;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.notify.NotificationService;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 社区审核（PRD F07 审核状态、F12 社区审核）：按原文语言看待审、修改待审、待审评论和举报。零回复列表见 WaitingService。
 * 举报里“可能有危险”的排最前，同时进值班客服的危机提醒（CommunityAlertService）。
 * 处置及撤销都通知当事人并留下经办记录。申诉通过后恢复合规版本，作者已删除的帖子不恢复。
 * 首版未做：并排展示争议译文、申诉流程和“涉及原处理人的申诉转交他人”。
 */
@Service
public class ModerationService {

    public record QueuePost(long id, String board, String lang, String kind, String title, String body, String nickname,
                            String status, String reason, String createdAt) {}

    public record QueueRevision(long id, long postId, String lang, String title, String body, String reason, String createdAt) {}

    public record QueueComment(long id, long postId, String lang, String body, String nickname, String createdAt) {}

    public record QueueReport(long id, String caseNo, String targetType, long targetId, Long postId, String reason, String note,
                              String excerpt, String createdAt) {}

    public record Queue(List<QueuePost> posts, List<QueueRevision> revisions, List<QueueComment> comments,
                        List<QueueReport> reports) {}

    public enum PostAction { APPROVE, REJECT, SUSPEND, REMOVE, RESTORE }

    private final JdbcClient db;
    private final Times times;
    private final NotificationService notifications;
    private final CommunityService community;

    public ModerationService(JdbcClient db, Times times, NotificationService notifications, CommunityService community) {
        this.db = db;
        this.times = times;
        this.notifications = notifications;
        this.community = community;
    }

    @Transactional(readOnly = true)
    public Queue queue(String lang) {
        String langFilter = lang == null ? "" : " and p.lang = :lang";
        var posts = db.sql("""
                        select p.id, p.board, p.lang, p.kind, p.title, p.body, cp.nickname, p.status, p.review_reason as reason, p.created_at
                        from post p join community_profile cp on cp.user_id = p.author_id where p.status = 'PENDING'""" + langFilter
                        + " order by p.created_at")
                .params(lang == null ? Map.of() : Map.of("lang", lang)).query(this::queuePost).list();
        var revisions = db.sql("""
                        select r.id, r.post_id, p.lang, r.title, r.body, r.reason, r.created_at from post_revision r join post p on p.id = r.post_id
                        where r.status = 'PENDING'""" + langFilter + " order by r.created_at")
                .params(lang == null ? Map.of() : Map.of("lang", lang))
                .query((rs, i) -> new QueueRevision(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5),
                        rs.getString(6), Times.iso(rs.getObject(7, LocalDateTime.class)))).list();
        var comments = db.sql("""
                        select c.id, c.post_id, p.lang, c.body, cp.nickname, c.created_at from post_comment c join post p on p.id = c.post_id
                        join community_profile cp on cp.user_id = c.author_id where c.status = 'PENDING'""" + langFilter + " order by c.created_at")
                .params(lang == null ? Map.of() : Map.of("lang", lang))
                .query((rs, i) -> new QueueComment(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5),
                        Times.iso(rs.getObject(6, LocalDateTime.class)))).list();
        var reports = db.sql("""
                        select id, case_no, target_type, target_id, reason, note, created_at from community_report where status = 'OPEN'
                        order by case when reason = 'DANGER' then 0 else 1 end, created_at""")
                .query((rs, i) -> {
                    String type = rs.getString(3);
                    long target = rs.getLong(4);
                    Long postId = "POST".equals(type) ? Long.valueOf(target)
                            : db.sql("select post_id from post_comment where id = :id").param("id", target).query(Long.class).optional().orElse(null);
                    String text = "POST".equals(type)
                            ? db.sql("select title from post where id = :id").param("id", target).query(String.class).optional().orElse("")
                            : db.sql("select body from post_comment where id = :id").param("id", target).query(String.class).optional().orElse("");
                    return new QueueReport(rs.getLong(1), rs.getString(2), type, target, postId, rs.getString(5), rs.getString(6),
                            CommunityService.excerpt(text, 80), Times.iso(rs.getObject(7, LocalDateTime.class)));
                }).list();
        return new Queue(posts, revisions, comments, reports);
    }

    private QueuePost queuePost(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new QueuePost(rs.getLong("id"), rs.getString("board"), rs.getString("lang"), rs.getString("kind"), rs.getString("title"),
                rs.getString("body"), rs.getString("nickname"), rs.getString("status"), rs.getString("reason"),
                Times.iso(rs.getObject("created_at", LocalDateTime.class)));
    }

    @Transactional
    public void decidePost(long actor, long postId, PostAction action, String reason) {
        var p = community.post(postId).orElseThrow(CommunityService::gone);
        var now = times.nowUtc();
        String from = p.status();
        String to = switch (action) {
            case APPROVE -> require(from, List.of("PENDING"), "PUBLISHED");
            case REJECT -> require(from, List.of("PENDING"), "REJECTED");
            case SUSPEND -> require(from, List.of("PUBLISHED"), "SUSPENDED");
            case REMOVE -> require(from, List.of("PENDING", "PUBLISHED", "SUSPENDED"), "REMOVED");
            case RESTORE -> require(from, List.of("SUSPENDED", "REMOVED"), "PUBLISHED");
        };
        db.sql("""
                        update post set status = :s, review_reason = :r, published_at = coalesce(published_at, :pub), updated_at = :t
                        where id = :id and status = :from""")
                .param("s", to).param("r", reason).param("pub", "PUBLISHED".equals(to) ? now : null).param("t", now)
                .param("id", postId).param("from", from).update();
        log(actor, "POST", postId, action.name(), reason);
        notifications.send(p.authorId(), "POST_REVIEWED", Map.of("postId", String.valueOf(postId), "action", action.name(),
                "reason", reason == null ? "" : reason), "/community/p/" + postId, true);
    }

    @Transactional
    public void decideRevision(long actor, long revisionId, boolean approve, String reason) {
        record Rev(long postId, String title, String body, String tags, String status) {}
        var r = db.sql("select post_id, title, body, tags, status from post_revision where id = :id").param("id", revisionId)
                .query(Rev.class).optional().filter(x -> "PENDING".equals(x.status()))
                .orElseThrow(() -> ApiException.notFound("REVISION_NOT_FOUND", "找不到待审的修改"));
        var now = times.nowUtc();
        db.sql("update post_revision set status = :s, reason = :r, decided_at = :t where id = :id")
                .param("s", approve ? "APPROVED" : "REJECTED").param("r", reason).param("t", now).param("id", revisionId).update();
        if (approve) community.applyRevision(r.postId(), r.title(), r.body(), r.tags(), now);
        log(actor, "REVISION", revisionId, approve ? "APPROVE" : "REJECT", reason);
        var authorId = community.post(r.postId()).orElseThrow().authorId();
        notifications.send(authorId, "POST_REVIEWED", Map.of("postId", String.valueOf(r.postId()),
                "action", approve ? "REVISION_APPROVE" : "REVISION_REJECT", "reason", reason == null ? "" : reason),
                "/community/p/" + r.postId(), true);
    }

    @Transactional
    public void decideComment(long actor, long commentId, boolean approve, String reason) {
        record C(long postId, long authorId, String status, boolean effective, boolean followUp) {}
        var c = db.sql("select post_id, author_id, status, effective, follow_up from post_comment where id = :id").param("id", commentId).query(C.class)
                .optional().orElseThrow(() -> ApiException.notFound("COMMENT_NOT_FOUND", "找不到这条评论"));
        if (approve && !"PENDING".equals(c.status())) throw ApiException.conflict("NOT_PENDING", "这条评论不在待审状态");
        db.sql("update post_comment set status = :s, approved_at = coalesce(:t, approved_at) where id = :id").param("s", approve ? "VISIBLE" : "REMOVED")
                .param("t", approve ? times.nowUtc() : null).param("id", commentId).update();
        log(actor, "COMMENT", commentId, approve ? "APPROVE" : "REMOVE", reason);
        if (approve) {
            community.post(c.postId()).ifPresent(p -> {
                if (c.followUp()) community.notifyFollowUp(p);
                else community.notifyReply(p, null, c.authorId(), c.effective() && community.claimFirstReply(p, c.authorId()));
            });
        } else {
            PostRules.refreshAnswered(db, c.postId());
            notifications.send(c.authorId(), "COMMENT_REMOVED", Map.of("postId", String.valueOf(c.postId()), "reason", reason == null ? "" : reason),
                    "/community/p/" + c.postId(), true);
        }
    }

    /** UPHOLD 成立并下架；KEEP 成立但内容留着，用于“可能有危险”，不能因为有人担心就把求助的话删掉；DISMISS 不成立 */
    public enum ReportAction { UPHOLD, KEEP, DISMISS }

    /** 举报成立时下架对象；结论通知举报者。“可能有危险”的举报另有危机提醒，仍由值班的人处理 */
    @Transactional
    public void decideReport(long actor, long reportId, ReportAction action, String reason) {
        boolean uphold = action != ReportAction.DISMISS;
        record R(String caseNo, long reporterId, String targetType, long targetId, String status) {}
        var r = db.sql("select case_no, reporter_id, target_type, target_id, status from community_report where id = :id")
                .param("id", reportId).query(R.class).optional().filter(x -> "OPEN".equals(x.status()))
                .orElseThrow(() -> ApiException.notFound("REPORT_NOT_FOUND", "找不到未结的举报"));
        var now = times.nowUtc();
        db.sql("update community_report set status = :s, decided_by = :a, decided_at = :t where id = :id")
                .param("s", uphold ? "UPHELD" : "DISMISSED").param("a", actor).param("t", now).param("id", reportId).update();
        if (action == ReportAction.UPHOLD) {
            if ("POST".equals(r.targetType())) {
                var p = community.post(r.targetId()).orElseThrow();
                if (!List.of("DELETED", "REMOVED").contains(p.status())) decidePost(actor, r.targetId(), PostAction.REMOVE, reason);
            } else {
                decideComment(actor, r.targetId(), false, reason);
            }
        }
        log(actor, "REPORT", reportId, action.name(), reason);
        notifications.send(r.reporterId(), "REPORT_RESULT", Map.of("caseNo", r.caseNo(), "result", uphold ? "UPHELD" : "DISMISSED"),
                null, true);
    }

    private static String require(String from, List<String> allowed, String to) {
        if (!allowed.contains(from)) throw ApiException.conflict("STATUS_CONFLICT", "当前状态不能这样处理");
        return to;
    }

    private void log(long actor, String type, long id, String action, String reason) {
        db.sql("insert into moderation_log (actor_id, target_type, target_id, action, reason, created_at) values (:a, :t, :id, :ac, :r, :now)")
                .param("a", actor).param("t", type).param("id", id).param("ac", action).param("r", reason).param("now", times.nowUtc()).update();
    }
}
