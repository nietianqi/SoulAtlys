package com.soulatlys.privacy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.AuthService;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.tarot.TarotService;
import com.soulatlys.tarot.TarotService.Theme;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;

/** 到期自动删除：期限和隐私政策「保存多久」一致，到期的删掉，没到期的、账号里的和社区案件都不动。 */
@SpringBootTest
@Import(TestClock.Config.class)
class RetentionServiceTest {

    private static final String QUIZ = "conflict-style";

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired JdbcClient db;
    @Autowired RetentionService retention;
    @Autowired AuthService auth;
    @Autowired AppUserRepository users;
    @Autowired TarotService tarot;
    @Autowired QuizService quizzes;
    @Autowired ContentService content;

    @BeforeEach
    void freeze() {
        clock.freezeAtNoon();
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    @Test
    void codesGoAfterADayAndTheHourlyLimitStillHolds() {
        String email = UUID.randomUUID() + "@test.example";
        for (int i = 0; i < 5; i++) auth.start(email);
        retention.purgeCodes();
        assertThat(codes(email)).isEqualTo(5);
        assertThatThrownBy(() -> auth.start(email)).isInstanceOf(ApiException.class).extracting("code").isEqualTo("TOO_MANY_CODES");

        clock.advance(Duration.ofHours(23));
        String latest = auth.start(email);
        retention.purgeCodes();
        assertThat(codes(email)).isEqualTo(6);

        // 满一天的删掉，刚发的还能用来登录
        clock.advance(Duration.ofHours(1).plusSeconds(1));
        retention.purgeCodes();
        assertThat(codes(email)).isEqualTo(1);
        clock.advance(Duration.ofHours(-1));
        assertThat(auth.verify(email, latest, true, "ja", null).created()).isTrue();
    }

    @Test
    void guestRecordsGoAfterThirtyDaysAndAccountsKeepTheirs() {
        var guest = new Viewer(null, UUID.randomUUID().toString());
        var member = new Viewer(member(), null);
        for (var who : List.of(guest, member)) {
            tarot.draw(who, Theme.values()[0], Lang.ZH_HANS);
            submit(who);
        }
        // 游客做完以后登录，结果已经存进账号，不再算游客的
        var returning = new Viewer(null, UUID.randomUUID().toString());
        long claimed = submit(returning);
        var owner = new Viewer(member(), returning.clientId());
        assertThat(quizzes.claim(owner, List.of(new QuizService.GuestAttempt(claimed, answers())))).hasSize(1);

        clock.advance(Duration.ofDays(30));
        retention.purgeGuests();
        assertThat(draws(guest)).isEqualTo(1);
        assertThat(guestAttempts(guest)).isEqualTo(1);

        clock.advance(Duration.ofDays(1));
        tarot.draw(guest, Theme.values()[0], Lang.ZH_HANS);
        long fresh = submit(guest);
        retention.purgeGuests();
        // 同一台设备上，旧的删掉，今天的留着
        assertThat(draws(guest)).isEqualTo(1);
        assertThat(db.sql("select tokyo_date from daily_usage where subject_key = :s").param("s", guest.subjectKey())
                .query(LocalDate.class).single()).isEqualTo(times.today());
        assertThat(db.sql("select id from quiz_attempt where client_id = :c").param("c", guest.clientId()).query(Long.class).list())
                .containsExactly(fresh);

        assertThat(draws(member)).isEqualTo(1);
        assertThat(attempts(member)).isEqualTo(1);
        assertThat(attempts(owner)).isEqualTo(1);
    }

    /** 社区内容和案件没有自动清除期限，隐私政策和注销页就是这么写的。以后要定期限，先改这里 */
    @Test
    void deletedPostsReportsAndClosureTicketsStay() {
        long author = member();
        long post = insert("""
                insert into post (author_id, request_id, board, kind, lang, title, body, tags, status, version, created_at, updated_at)
                values (:u, :r, 'MOOD', 'SHARE', 'ja', 't', 'b', '', 'DELETED', 1, :t, :t)""", author);
        db.sql("insert into post_comment (post_id, author_id, body, role, status, created_at) values (:p, :u, 'c', 'USER', 'REMOVED', :t)")
                .param("p", post).param("u", author).param("t", times.nowUtc()).update();
        long report = insert("""
                insert into community_report (case_no, reporter_id, target_type, target_id, reason, status, created_at)
                values (:r, :u, 'POST', 1, 'OTHER', 'OPEN', :t)""", author);
        long ticket = insert("""
                insert into account_closure (ticket, user_id, email_hash, status, created_at)
                values (:r, :u, 'x', 'PROCESSING', :t)""", author);

        clock.advance(Duration.ofDays(400));
        retention.purgeCodes();
        retention.purgeGuests();

        assertThat(exists("post", post)).isTrue();
        assertThat(db.sql("select count(*) from post_comment where post_id = :p").param("p", post).query(Long.class).single()).isEqualTo(1);
        assertThat(exists("community_report", report)).isTrue();
        assertThat(exists("account_closure", ticket)).isTrue();
    }

    private long member() {
        return users.save(new AppUser(UUID.randomUUID() + "@test.example", "member", "ja", times.nowUtc())).getId();
    }

    private List<Integer> answers() {
        return Collections.nCopies(content.quiz(QUIZ, Lang.ZH_HANS).orElseThrow().questions().size(), 4);
    }

    private long submit(Viewer who) {
        return quizzes.submit(QUIZ, who, answers(), null, Lang.ZH_HANS).attemptId();
    }

    private long codes(String email) {
        return db.sql("select count(*) from login_code where email = :e").param("e", email).query(Long.class).single();
    }

    private long draws(Viewer who) {
        return db.sql("select count(*) from daily_usage where subject_key = :s").param("s", who.subjectKey()).query(Long.class).single();
    }

    private long guestAttempts(Viewer who) {
        return db.sql("select count(*) from quiz_attempt where client_id = :c").param("c", who.clientId()).query(Long.class).single();
    }

    private long attempts(Viewer who) {
        return db.sql("select count(*) from quiz_attempt where user_id = :u").param("u", who.userId()).query(Long.class).single();
    }

    private boolean exists(String table, long id) {
        return db.sql("select count(*) from " + table + " where id = :id").param("id", id).query(Long.class).single() == 1;
    }

    private long insert(String sql, long user) {
        var key = new GeneratedKeyHolder();
        db.sql(sql).param("u", user).param("r", UUID.randomUUID().toString().substring(0, 16)).param("t", times.nowUtc()).update(key, "id");
        return key.getKey().longValue();
    }
}
