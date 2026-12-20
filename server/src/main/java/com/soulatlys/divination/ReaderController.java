package com.soulatlys.divination;

import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import java.util.List;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/readers")
public class ReaderController {
    public record Form(String specialty, String lang, boolean accepted) {}
    public record Application(long id, String specialty, String lang, String status, int revision) {}
    public record Review(int revision, Boolean approve) {}
    private final JdbcClient db;
    private final Times times;
    private final AppUserRepository users;
    private final boolean enabled;
    private static final String FIELDS = "select id, specialty, lang, status, revision from reader_application ";

    public ReaderController(JdbcClient db, Times times, AppUserRepository users,
                            @Value("${app.reader-pilot:false}") boolean enabled) {
        this.db = db;
        this.times = times;
        this.users = users;
        this.enabled = enabled;
    }

    private long check(Viewer v, boolean staff) {
        if (!enabled) throw ApiException.notFound("FEATURE_CLOSED", "未开放");
        long id = v.requireUser();
        if (staff && !users.findById(id).map(u -> u.hasRole("SUPPORT")).orElse(false))
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "需要审核权限");
        return id;
    }

    @GetMapping("/me")
    public List<Application> mine(Viewer v) {
        return db.sql(FIELDS + "where user_id = :u").param("u", check(v, false)).query(Application.class).list();
    }

    @PostMapping("/me")
    @Transactional
    public Application apply(Viewer v, @RequestBody Form form) {
        long id = check(v, false);
        if (!form.accepted() || form.specialty() == null || !Set.of("TAROT","ASTRO").contains(form.specialty())
                || form.lang() == null || Lang.fromTag(form.lang()).isEmpty())
            throw ApiException.badRequest("INVALID_APPLICATION", "请确认方向、语言与服务边界");
        if (db.sql("select id from app_user where id=:u and status='ACTIVE' for update")
                .param("u", id).query(Long.class).optional().isEmpty()) throw ApiException.unauthorized();
        var rows = mine(v);
        if (rows.isEmpty()) {
            db.sql("insert into reader_application(user_id,specialty,lang,status,revision,submitted_at) values(:u,:s,:l,'PENDING',1,:now)")
                    .param("u", id).param("s", form.specialty()).param("l", form.lang()).param("now", times.nowUtc()).update();
        } else if (rows.getFirst().status().equals("RETURNED")) {
            db.sql("update reader_application set status='PENDING', revision=revision+1, specialty=:s, lang=:l, submitted_at=:now, reviewed_by=null, reviewed_at=null where user_id=:u")
                    .param("s", form.specialty()).param("l", form.lang()).param("now", times.nowUtc()).param("u", id).update();
        } else return rows.getFirst();
        return mine(v).getFirst();
    }

    @DeleteMapping("/me")
    public void withdraw(Viewer v) {
        db.sql("delete from reader_application where user_id=:u").param("u", check(v, false)).update();
    }

    @GetMapping("/queue")
    public List<Application> queue(Viewer v) {
        return db.sql(FIELDS + "where status='PENDING' and user_id<>:u order by submitted_at, id limit 100")
                .param("u", check(v, true)).query(Application.class).list();
    }

    @PostMapping("/{id}/review")
    public void review(Viewer v, @PathVariable long id, @RequestBody Review r) {
        if (r.approve() == null) throw ApiException.badRequest("INVALID_REVIEW", "请选择审核结论");
        int n = db.sql("""
                update reader_application set status=:status, reviewed_by=:u, reviewed_at=:now, revision=revision+1
                where id=:id and status='PENDING' and revision=:revision and user_id<>:u
                """).param("status", r.approve() ? "SHORTLISTED" : "RETURNED").param("u", check(v, true))
                .param("now", times.nowUtc()).param("id", id).param("revision", r.revision()).update();
        if (n != 1) throw ApiException.conflict("STALE_APPLICATION", "请刷新审核队列");
    }
}
