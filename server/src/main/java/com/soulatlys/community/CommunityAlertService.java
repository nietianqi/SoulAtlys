package com.soulatlys.community;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.notify.DutyDesk;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 社区帖子或评论命中风险词时提醒值班客服，由客服在运营后台处理。
 * 通知和邮件不写内容；后台列表直接读原帖原评论，作者删掉后就不再显示文字。
 */
@Service
public class CommunityAlertService {

    /** 怎么处理的：已联系本人、已在帖子下回应、确认没有危险 */
    public enum Result { CONTACTED, REPLIED, NO_DANGER }

    /**
     * 一条帖子或一条评论一行，commentId 为空表示帖子本身。id 是看到的最后一条提醒，之后又出现的不会被一起划掉。
     * text 为空表示作者已经删除；open 表示现在能在社区里打开。
     */
    public record Alert(long id, long postId, Long commentId, String lang, String title, String text, boolean open, String firstAt) {}

    private record Target(long postId, Long commentId) {}

    private final JdbcClient db;
    private final Times times;
    private final DutyDesk desk;

    public CommunityAlertService(JdbcClient db, Times times, DutyDesk desk) {
        this.db = db;
        this.times = times;
        this.desk = desk;
    }

    /** 同一帖里（含评论）还有没处理的提醒时只记一条，不重复通知 */
    void raise(long postId, Long commentId) {
        boolean waiting = db.sql("select count(*) from community_alert where post_id = :p and handled_at is null")
                .param("p", postId).query(Long.class).single() > 0;
        db.sql("insert into community_alert (post_id, comment_id, created_at) values (:p, :c, :t)")
                .param("p", postId).param("c", commentId).param("t", times.nowUtc()).update();
        if (!waiting) desk.call("OPS_COMMUNITY_ALERT", Map.of(), "社区帖子 " + postId + " 出现危机信号");
    }

    /** 还没处理的，最早的在前 */
    @Transactional(readOnly = true)
    public List<Alert> pending() {
        var cutoff = times.nowUtc().minusHours(CommunityService.DAY_HOURS);
        return db.sql("""
                        select a.last_id, a.post_id, a.comment_id, a.first_at, p.lang, p.title, p.body, p.status, p.visibility, p.published_at,
                        c.body as comment_body, c.status as comment_status,
                        (select r.body from post_revision r where r.post_id = p.id and r.status = 'PENDING' order by r.id desc limit 1) as revision
                        from (select post_id, comment_id, min(created_at) as first_at, max(id) as last_id from community_alert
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
                            postGone ? "" : rs.getString("title"), text, open, Times.iso(rs.getObject("first_at", LocalDateTime.class)));
                }).list();
    }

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
    }
}
