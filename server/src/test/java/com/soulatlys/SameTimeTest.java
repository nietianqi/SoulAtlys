package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.PasswordService;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.community.CommunityService;
import com.soulatlys.community.CommunityService.Profile;
import com.soulatlys.journal.MoodController;
import com.soulatlys.usage.DailyUsageService;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 同一时刻的多个请求：连点两次、开两个标签页，都不能报错，也不能多记一条。 */
@SpringBootTest
class SameTimeTest {

    @Autowired DailyUsageService usage;
    @Autowired MoodController moods;
    @Autowired CommunityService community;
    @Autowired AppUserRepository users;
    @Autowired PasswordService passwords;
    @Autowired Times times;
    @Autowired JdbcClient db;

    @Test
    void theSamePersonDrawsOnceEvenWithSeveralRequestsAtOnce() throws Exception {
        for (int round = 0; round < 10; round++) {
            String who = "c:" + UUID.randomUUID();
            var results = together(6, i -> usage.once(who, "DAILY_TAROT", times.today(), ignored -> "card-" + i));
            assertThat(results).hasSize(6).containsOnly(results.getFirst());
            assertThat(db.sql("select used from daily_usage where subject_key = :s").param("s", who).query(Integer.class).list())
                    .containsExactly(1);
        }
    }

    @Test
    void theDailyLimitHoldsWithSeveralRequestsAtOnce() throws Exception {
        String who = "c:" + UUID.randomUUID();
        var results = together(6, i -> {
            try {
                usage.consume(who, "ANSWER_BOOK", times.today(), 3, before -> before == null ? "" + i : before + "," + i);
                return "ok";
            } catch (ApiException e) {
                return e.code();
            }
        });
        assertThat(results.stream().filter("ok"::equals)).hasSize(3);
        assertThat(results.stream().filter("DAILY_LIMIT"::equals)).hasSize(3);
    }

    @Test
    void theSameDaysMoodIsSavedOnce() throws Exception {
        var v = member();
        String day = times.today().toString();
        together(6, i -> moods.set(v, day, new MoodController.SetRequest(i % 5, null)));
        assertThat(moods.list(v, day, day)).hasSize(1);
    }

    @Test
    void onlyOnePersonGetsANicknameAndTheOthersAreTold() throws Exception {
        var people = new ArrayList<Viewer>();
        for (int i = 0; i < 6; i++) people.add(member());
        String wanted = "竞" + UUID.randomUUID().toString().substring(0, 8);
        var results = together(6, i -> save(people.get(i), wanted));
        assertThat(results.stream().filter("ok"::equals)).hasSize(1);
        assertThat(results.stream().filter("NICKNAME_TAKEN"::equals)).hasSize(5);

        // 同一个人连着保存两次：都成功
        var again = member();
        assertThat(together(6, i -> save(again, "连" + again.userId()))).containsOnly("ok");
    }

    @Test
    void followingAndBlockingTwiceAtOnceIsFine() throws Exception {
        var a = member();
        var b = member();
        String name = "友" + b.userId();
        assertThat(save(b, name)).isEqualTo("ok");
        together(6, i -> {
            community.follow(a, name, true);
            return "ok";
        });
        assertThat(db.sql("select count(*) from community_follow where follower_id = :a").param("a", a.userId()).query(Long.class).single())
                .isEqualTo(1);
        together(6, i -> {
            community.block(a, name, true);
            return "ok";
        });
        assertThat(community.blocked(a)).containsExactly(name);
    }

    /** 连点两次举报只开一个案件；几个人同时担心同一条帖子，只提醒值班的人一次 */
    @Test
    void reportingTwiceAtOnceOpensOneCaseAndOneAlert() throws Exception {
        var author = member();
        assertThat(save(author, "帖" + author.userId())).isEqualTo("ok");
        for (int round = 0; round < 10; round++) {
            var now = times.nowUtc();
            db.sql("""
                            insert into post (author_id, request_id, board, kind, want, lang, title, body, tags, status, version, published_at, created_at, updated_at)
                            values (:a, :r, 'LOVE', 'HELP', 'LISTEN', 'zh-Hans', '标题', '正文', '', 'PUBLISHED', 1, :t, :t, :t)""")
                    .param("a", author.userId()).param("r", UUID.randomUUID().toString()).param("t", now).update();
            long post = db.sql("select max(id) from post where author_id = :a").param("a", author.userId()).query(Long.class).single();

            var one = member();
            var cases = together(6, i -> community.report(one, "POST", post, "SPAM", null).caseNo());
            assertThat(cases).hasSize(6).containsOnly(cases.getFirst());

            var people = new ArrayList<Viewer>();
            for (int i = 0; i < 6; i++) people.add(member());
            together(6, i -> community.report(people.get(i), "POST", post, "DANGER", null).caseNo());
            assertThat(db.sql("select count(*) from community_alert where post_id = :p").param("p", post).query(Long.class).single()).isEqualTo(1);
        }
    }

    /** 同时发很多个请求猜密码，也只能试 5 次 */
    @Test
    void guessingAPasswordInParallelStillStopsAfterFive() throws Exception {
        String email = "guess-" + UUID.randomUUID() + "@example.com";
        var results = together(6, i -> guess(email) + "," + guess(email));
        var codes = results.stream().flatMap(r -> java.util.Arrays.stream(r.split(","))).toList();
        assertThat(codes.stream().filter("PASSWORD_WRONG"::equals)).hasSize(5);
        assertThat(codes.stream().filter("PASSWORD_LOCKED"::equals)).hasSize(7);
    }

    private String guess(String email) {
        try {
            passwords.login(email, "wrong password", null);
            return "ok";
        } catch (ApiException e) {
            return e.code();
        }
    }

    /** 测试库 H2 不会出现 MySQL 的间隙锁死锁，只能在这里守住这项配置 */
    @Test
    void mysqlRunsAtReadCommitted() throws Exception {
        assertThat(Files.readString(Path.of("src/main/resources/application.properties")))
                .contains("spring.datasource.hikari.transaction-isolation=TRANSACTION_READ_COMMITTED");
    }

    private String save(Viewer v, String nickname) {
        try {
            community.saveProfile(v, new Profile(nickname, "moon", true));
            return "ok";
        } catch (ApiException e) {
            return e.code();
        }
    }

    private Viewer member() {
        var u = users.save(new AppUser("s" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "test", "zh-Hans", times.nowUtc()));
        return new Viewer(u.getId(), null);
    }

    private interface Task<T> {
        T run(int i) throws Exception;
    }

    private static <T> List<T> together(int n, Task<T> task) throws Exception {
        var start = new CyclicBarrier(n);
        try (var pool = Executors.newFixedThreadPool(n)) {
            var calls = new ArrayList<Callable<T>>();
            for (int i = 0; i < n; i++) {
                int at = i;
                calls.add(() -> {
                    start.await();
                    return task.run(at);
                });
            }
            var out = new ArrayList<T>();
            for (var f : pool.invokeAll(calls)) out.add(f.get());
            return out;
        }
    }
}
