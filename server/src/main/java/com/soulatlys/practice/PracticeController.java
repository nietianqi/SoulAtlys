package com.soulatlys.practice;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 自助练习做完以后的感觉：登录用户自己点的才记，只对本人可见，不进推荐、匹配和统计。
 * 只告诉本人每个练习做过几次、几次觉得好一点，不替用户下结论说哪个有效。
 */
@RestController
@RequestMapping("/api/practice")
public class PracticeController {

    public enum Feeling { BETTER, SAME, WORSE }

    public record DoneRequest(@NotBlank @Size(max = 64) String clientKey, @NotNull String practice, @NotNull Feeling feeling) {}

    /** 一个练习做过几次、其中几次觉得好一点 */
    public record Tally(String practice, int times, int better) {}

    /** 和网页的 lib/practice.ts 一一对应 */
    static final Set<String> PRACTICES = Set.of("breathing", "grounding", "muscle-relaxation", "cognitive-shuffle", "worry-time", "thought-record");
    /** 一天最多记这么多次，正常用不到，防止被脚本写满 */
    static final int DAILY = 50;

    private final JdbcClient db;
    private final Times times;

    public PracticeController(JdbcClient db, Times times) {
        this.db = db;
        this.times = times;
    }

    /** 同一遍改选别的感觉时覆盖原来那一行，不会多算一次 */
    @PostMapping
    @Transactional
    public Tally done(Viewer viewer, @Valid @RequestBody DoneRequest req) {
        long user = viewer.requireUser();
        if (!PRACTICES.contains(req.practice())) throw ApiException.badRequest("PRACTICE_INVALID", "没有这个练习");
        // 同一个账号串行执行查重、限额与写入。相同编号只能修改原练习，不能覆盖其他练习。
        db.sql("select id from app_user where id = :u for update").param("u", user).query(Long.class).single();
        var previous = db.sql("select practice from practice_log where user_id = :u and client_key = :k")
                .param("u", user).param("k", req.clientKey()).query(String.class).optional();
        if (previous.isPresent()) {
            if (!previous.get().equals(req.practice())) {
                throw new ApiException(HttpStatus.CONFLICT, "PRACTICE_KEY_CONFLICT", "这个编号已用于另一个练习");
            }
            db.sql("update practice_log set feeling = :f where user_id = :u and client_key = :k")
                    .param("f", req.feeling().name()).param("u", user).param("k", req.clientKey()).update();
        } else {
            int today = db.sql("select count(*) from practice_log where user_id = :u and created_at >= :s")
                    .param("u", user).param("s", Times.tokyoStartUtc(times.today())).query(Integer.class).single();
            if (today >= DAILY) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "BUSY", "请稍后重试");
            db.sql("insert into practice_log (user_id, client_key, practice, feeling, created_at) values (:u, :k, :p, :f, :t)")
                    .param("u", user).param("k", req.clientKey()).param("p", req.practice()).param("f", req.feeling().name())
                    .param("t", times.nowUtc()).update();
        }
        return tally(db, user, null).stream().filter(t -> t.practice().equals(req.practice())).findFirst().orElse(new Tally(req.practice(), 0, 0));
    }

    /** 做过的练习，做得最多的在前面 */
    @GetMapping
    @Transactional(readOnly = true)
    public List<Tally> mine(Viewer viewer) {
        return tally(db, viewer.requireUser(), null);
    }

    /** since 为空时数全部；周回顾和月回顾只数那几天 */
    public static List<Tally> tally(JdbcClient db, long user, LocalDateTime since) {
        return db.sql("""
                        select practice, count(*) as times, sum(case when feeling = 'BETTER' then 1 else 0 end) as better from practice_log
                        where user_id = :u and created_at >= :s group by practice order by times desc, practice""")
                .param("u", user).param("s", since == null ? LocalDateTime.of(2000, 1, 1, 0, 0) : since)
                .query((rs, i) -> new Tally(rs.getString(1), rs.getInt(2), rs.getInt(3))).list();
    }
}
