package com.soulatlys.notify;

import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.common.Json;
import com.soulatlys.common.Times;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 站内提醒和邮件（PRD 附录 B 通知清单）。首版只用站内提醒和邮件，不发推送。
 * 参数里只放编号、时间、金额和状态，不放心事、帖子正文、会谈主题、测评结果或分享内容。
 * 文案由前端按用户当前的界面语言渲染；邮件按账号语言发送，哪些会真的寄出见 ReminderMail，其他的写日志。
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    public record Item(long id, String kind, Map<String, String> params, String link, boolean read, String createdAt) {}

    private record Row(long id, String kind, String params, String link, java.time.LocalDateTime readAt, java.time.LocalDateTime createdAt) {}

    private final JdbcClient db;
    private final Times times;
    private final AppUserRepository users;
    private final ReminderMail reminders;

    public NotificationService(JdbcClient db, Times times, AppUserRepository users, ReminderMail reminders) {
        this.reminders = reminders;
        this.db = db;
        this.times = times;
        this.users = users;
    }

    /** 站内提醒；mail 为 true 时另发邮件 */
    public void send(long userId, String kind, Map<String, String> params, String link, boolean mail) {
        db.sql("insert into notification (user_id, kind, params, link, created_at) values (:u, :k, :p, :l, :t)")
                .param("u", userId).param("k", kind).param("p", Json.write(params)).param("l", link).param("t", times.nowUtc())
                .update();
        if (mail) {
            users.findById(userId).ifPresent(u -> {
                if (!reminders.send(u, kind, params, link)) log.info("[邮件未接入] 发给用户 {}（{}）：{} {}", userId, u.getLocale(), kind, params);
            });
        }
    }

    @Transactional(readOnly = true)
    public List<Item> list(long userId) {
        return db.sql("select id, kind, params, link, read_at, created_at from notification where user_id = :u order by created_at desc, id desc limit 50")
                .param("u", userId).query(Row.class).list().stream()
                .map(r -> new Item(r.id(), r.kind(), Json.stringMap(r.params()), r.link(), r.readAt() != null, Times.iso(r.createdAt())))
                .toList();
    }

    @Transactional(readOnly = true)
    public long unread(long userId) {
        return db.sql("select count(*) from notification where user_id = :u and read_at is null").param("u", userId).query(Long.class).single();
    }

    @Transactional
    public void readAll(long userId) {
        db.sql("update notification set read_at = :t where user_id = :u and read_at is null").param("t", times.nowUtc()).param("u", userId).update();
    }
}
