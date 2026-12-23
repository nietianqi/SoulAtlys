package com.soulatlys.notify;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** 提醒值班客服（角色 SUPPORT）：站内和邮件都发，都只写去哪里处理，不写用户的内容 */
@Component
public class DutyDesk {

    private static final Logger log = LoggerFactory.getLogger(DutyDesk.class);

    private final JdbcClient db;
    private final NotificationService notifications;

    public DutyDesk(JdbcClient db, NotificationService notifications) {
        this.db = db;
        this.notifications = notifications;
    }

    /** about 只用于日志，写编号，不写内容 */
    public void call(String kind, Map<String, String> params, String about) {
        var staff = db.sql("select id from app_user where status = 'ACTIVE' and concat(',', roles, ',') like '%,SUPPORT,%'").query(Long.class).list();
        if (staff.isEmpty()) {
            log.error("{}：没有客服账号可以通知。请给值班人员的账号加上 SUPPORT 角色", about);
            return;
        }
        staff.forEach(id -> notifications.send(id, kind, params, "/ops", true));
        log.warn("{}：已通知 {} 位客服", about, staff.size());
    }
}
