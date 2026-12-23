package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 主动收藏的牌历。独立于每日限次、社区卡片和私人文字。 */
@Service
public class TarotCalendar {
    /** echo 是第二天回看时说的有没有共鸣，没回答时为 null */
    public record Day(String date, String code, Boolean echo) {}
    public record Month(String today, String month, List<Day> days) {}

    private final JdbcClient db;
    private final TarotService tarot;
    private final Times times;

    public TarotCalendar(JdbcClient db, TarotService tarot, Times times) {
        this.db = db;
        this.tarot = tarot;
        this.times = times;
    }

    @Transactional(readOnly = true)
    public Month month(Viewer viewer, YearMonth requested) {
        long id = viewer.requireUser();
        var today = times.today();
        var month = requested == null ? YearMonth.from(today) : requested;
        if (month.getYear() < 2000 || month.isAfter(YearMonth.from(today))) {
            throw ApiException.badRequest("MONTH_INVALID", "请选择有效的月份");
        }
        var days = db.sql("""
                select s.tokyo_date, s.card_code, u.echo from tarot_saved s
                left join daily_usage u on u.subject_key = :subject and u.kind = 'DAILY_TAROT' and u.tokyo_date = s.tokyo_date
                where s.user_id = :id and s.tokyo_date between :start and :end order by s.tokyo_date desc
                """).param("id", id).param("subject", Viewer.userKey(id)).param("start", month.atDay(1)).param("end", month.atEndOfMonth())
                .query((rs, n) -> new Day(rs.getDate(1).toLocalDate().toString(), rs.getString(2), (Boolean) rs.getObject(3))).list();
        return new Month(today.toString(), month.toString(), days);
    }

    @Transactional
    public Day save(Viewer viewer, LocalDate day, String expectedCode) {
        long id = viewer.requireUser();
        // 串行处理同一账号的保存。锁后再取东京日期，拒绝跨日残留页面。
        if (db.sql("select id from app_user where id = :id and status = 'ACTIVE' for update")
                .param("id", id).query(Long.class).optional().isEmpty()) throw ApiException.unauthorized();
        var current = tarot.today(viewer, null, Lang.DEFAULT);
        if (!current.date().equals(day.toString()) || !current.card().code().equals(expectedCode)) {
            throw ApiException.conflict("DRAW_CHANGED", "请重新查看当天牌面");
        }
        var existing = db.sql("select card_code from tarot_saved where user_id = :id and tokyo_date = :day for update")
                .param("id", id).param("day", day).query(String.class).optional();
        if (existing.isEmpty()) {
            db.sql("insert into tarot_saved (user_id, tokyo_date, card_code) values (:id, :day, :code)")
                    .param("id", id).param("day", day).param("code", current.card().code()).update();
        }
        return new Day(current.date(), current.card().code(), null);
    }

    /** 选过「以后都记下」的人，抽牌后直接收进牌历。没记成不影响抽牌 */
    public void keep(Viewer viewer, TarotService.DailyCard drawn) {
        if (!viewer.loggedIn()) return;
        boolean wanted = db.sql("select count(*) from app_user where id = :id and keep_readings = true")
                .param("id", viewer.userId()).query(Long.class).single() == 1;
        if (!wanted) return;
        // 两个请求同时到时后到的什么也不改
        db.sql("insert into tarot_saved (user_id, tokyo_date, card_code) values (:id, :day, :code) on duplicate key update card_code = card_code")
                .param("id", viewer.userId()).param("day", LocalDate.parse(drawn.date())).param("code", drawn.card().code()).update();
    }

    @Transactional
    public void remove(Viewer viewer, LocalDate day) {
        db.sql("delete from tarot_saved where user_id = :id and tokyo_date = :day")
                .param("id", viewer.requireUser()).param("day", day).update();
    }
}
