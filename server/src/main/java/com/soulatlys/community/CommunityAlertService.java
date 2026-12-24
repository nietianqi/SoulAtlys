package com.soulatlys.community;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.notify.DutyDesk;
import com.soulatlys.notify.NotificationService;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 社区帖子或评论命中风险词，或者有人说“我担心 TA 的安全”时，提醒值班客服，由客服在运营后台处理。
 * 通知和邮件不写内容；后台列表直接读原帖原评论，作者删掉后就不再显示文字。不显示是谁担心的。
 */
@Service
public class CommunityAlertService {

    /** 怎么处理的：已联系本人、已在帖子下回应、确认没有危险 */
    public enum Result { CONTACTED, REPLIED, NO_DANGER }

    /** 从哪里来：命中风险词，或有人举报“可能有危险” */
    enum Source { WORDS, REPORT }

    /**
     * 一条帖子或一条评论一行，commentId 为空表示帖子本身。id 是看到的最后一条提醒，之后又出现的不会被一起划掉。
     * text 为空表示作者已经删除；open 表示现在能在社区里打开。reported 表示有人担心 TA 的安全，note 是最近一次写的补充说明。
     */
    public record Alert(long id, long postId, Long commentId, String lang, String title, String text, boolean open, String firstAt,
                        boolean reported, String note) {}

    private record Target(long postId, Long commentId) {}

    private final JdbcClient db;
    private final Times times;
    private final DutyDesk desk;
    private final NotificationService notifications;

    public CommunityAlertService(JdbcClient db, Times times, DutyDesk desk, NotificationService notifications) {
        this.db = db;
        this.times = times;
        this.desk = desk;
        this.notifications = notifications;
    }

    /**
     * 同一帖里（含评论）还有没处理的提醒时只记一条，不重复通知。
     * 陪伴者领取了的马上收回，由值班的人处理，作者也不再看到“有人正在回应”。锁住帖子，免得同时又被领走。
     */
    void raise(long postId, Long commentId, Source source) {
        db.sql("select id from post where id = :p for update").param("p", postId).query(Long.class).optional();
        db.sql("delete from post_claim where post_id = :p").param("p", postId).update();
        long waiting = db.sql("select count(*) from community_alert where post_id = :p and handled_at is null")
                .param("p", postId).query(Long.class).single();
        // 好几个人都担心同一条内容，合并成一条
        if (source == Source.REPORT && db.sql("""
                        select count(*) from community_alert where post_id = :p and coalesce(comment_id, 0) = :c
                        and source = 'REPORT' and handled_at is null""")
                .param("p", postId).param("c", commentId == null ? 0 : commentId).query(Long.class).single() > 0) return;
        db.sql("insert into community_alert (post_id, comment_id, created_at, source) values (:p, :c, :t, :s)")
                .param("p", postId).param("c", commentId).param("t", times.nowUtc()).param("s", source.name()).update();
        if (waiting == 0) desk.call("OPS_COMMUNITY_ALERT", Map.of(), "社区帖子 " + postId + " 出现危机信号");
    }

    /** 这条帖子里有危机信号的人：还没处理的，或处理时没有确认“没有危险”的 */
    List<Long> atRisk(long postId) {
        return db.sql("""
                        select distinct coalesce(c.author_id, p.author_id) from community_alert a join post p on p.id = a.post_id
                        left join post_comment c on c.id = a.comment_id
                        where a.post_id = :p and (a.handled_at is null or a.result <> 'NO_DANGER')""")
                .param("p", postId).query(Long.class).list();
    }

    /** 还没处理的，最早的在前 */
    @Transactional(readOnly = true)
    public List<Alert> pending() {
        var cutoff = times.nowUtc().minusHours(CommunityService.DAY_HOURS);
        return db.sql("""
                        select a.last_id, a.post_id, a.comment_id, a.first_at, a.reported, p.lang, p.title, p.body, p.status, p.visibility, p.published_at,
                        c.body as comment_body, c.status as comment_status,
                        (select r.body from post_revision r where r.post_id = p.id and r.status = 'PENDING' order by r.id desc limit 1) as revision,
                        (select r.note from community_report r where r.reason = 'DANGER' and r.status = 'OPEN' and r.note is not null
                         and r.target_type = case when a.comment_id is null then 'POST' else 'COMMENT' end
                         and r.target_id = coalesce(a.comment_id, a.post_id) order by r.id desc limit 1) as worry
                        from (select post_id, comment_id, min(created_at) as first_at, max(id) as last_id,
                              max(case when source = 'REPORT' then 1 else 0 end) as reported from community_alert
                              where handled_at is null group by post_id, comment_id) a
                        join post p on p.id = a.post_id left join post_comment c on c.id = a.comment_id
                        order by a.first_at, a.last_id""")
                .query((rs, i) -> {
                    Long commentId = rs.getObject("comment_id") == null ? null : rs.getLong("comment_id");
                    boolean postGone = "DELETED".equals(rs.getString("status"));
                    var published = rs.getObject("published_at", LocalDateTime.class);
                    boolean open = "PUBLISHED".equals(rs.getString("status"))
                            && !("DAY".equals(rs.getString("visibility")) && !published.isAfter(cutoff))
                            && (commentId == null || "VISIBLE".equals(rs.getString("comment_status")));
                    String text;
                    if (commentId != null) text = "DELETED".equals(rs.getString("comment_status")) ? null : rs.getString("comment_body");
                    else if (postGone) text = null;
                    // 改过、还在等审核的新内容一起显示，危机信号可能只在新内容里
                    else text = rs.getString("revision") == null ? rs.getString("body") : rs.getString("body") + "\n\n→ " + rs.getString("revision");
                    return new Alert(rs.getLong("last_id"), rs.getLong("post_id"), commentId, rs.getString("lang"),
                            postGone ? "" : rs.getString("title"), text, open, Times.iso(rs.getObject("first_at", LocalDateTime.class)),
                            rs.getInt("reported") > 0, rs.getString("worry"));
                }).list();
    }

    /** 处理完一条，同一内容下“可能有危险”的举报也一起结案，告诉举报的人，不用版主再处理一次 */
    @Transactional
    public void handle(long actor, long id, Result result) {
        var t = db.sql("select post_id, comment_id from community_alert where id = :id").param("id", id).query(Target.class).optional()
                .orElseThrow(() -> ApiException.notFound("ALERT_NOT_FOUND", "找不到这条提醒"));
        int n = db.sql("""
                        update community_alert set handled_at = :t, handled_by = :a, result = :r
                        where post_id = :p and coalesce(comment_id, 0) = :c and handled_at is null and id <= :id""")
                .param("t", times.nowUtc()).param("a", actor).param("r", result.name()).param("p", t.postId())
                .param("c", t.commentId() == null ? 0 : t.commentId()).param("id", id).update();
        if (n == 0) throw ApiException.conflict("ALERT_HANDLED", "这条提醒已经处理过了");
        record Report(long id, String caseNo, long reporterId) {}
        String decision = result == Result.NO_DANGER ? "DISMISSED" : "UPHELD";
        // 只结看到提醒之前提交的；之后又有人担心的，会有新的提醒
        for (var r : db.sql("""
                        select r.id, r.case_no, r.reporter_id from community_report r where r.reason = 'DANGER' and r.status = 'OPEN'
                        and r.target_type = :type and r.target_id = :target
                        and not exists (select 1 from community_alert a where a.post_id = :p and coalesce(a.comment_id, 0) = :c
                                        and a.source = 'REPORT' and a.handled_at is null)""")
                .param("type", t.commentId() == null ? "POST" : "COMMENT").param("target", t.commentId() == null ? t.postId() : t.commentId())
                .param("p", t.postId()).param("c", t.commentId() == null ? 0 : t.commentId()).query(Report.class).list()) {
            db.sql("update community_report set status = :s, decided_by = :a, decided_at = :t where id = :id")
                    .param("s", decision).param("a", actor).param("t", times.nowUtc()).param("id", r.id()).update();
            notifications.send(r.reporterId(), "REPORT_RESULT", Map.of("caseNo", r.caseNo(), "result", decision), null, true);
        }
    }
}
