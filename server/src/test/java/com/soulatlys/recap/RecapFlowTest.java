package com.soulatlys.recap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import java.time.LocalDate;
import java.util.Collections;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 周回顾、月回顾：只数本人的、只数范围内的，不带出正文。 */
@SpringBootTest(properties = "app.stage=4")
@Import(TestClock.Config.class)
class RecapFlowTest {

    @Autowired TestClock clock;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired RecapController api;
    @Autowired QuizService quizzes;
    @Autowired JdbcClient db;

    @BeforeEach
    void freeze() {
        clock.freezeAtNoon();
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    private Viewer user() {
        return new Viewer(users.save(new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc())).getId(), null);
    }

    private void mood(Viewer v, LocalDate day, int mood) {
        db.sql("insert into mood_day (user_id, mood_date, mood, note, updated_at) values (:u, :d, :m, '不该出现的备注', :t)")
                .param("u", v.userId()).param("d", day).param("m", mood).param("t", times.nowUtc()).update();
    }

    private void note(Viewer v, int daysAgo) {
        db.sql("insert into journal_entry (user_id, feeling, topic, created_at, updated_at) values (:u, '不该出现的正文', 'EMOTION', :t, :t)")
                .param("u", v.userId()).param("t", times.nowUtc().minusDays(daysAgo)).update();
    }

    private void practice(Viewer v, LocalDate... days) {
        db.sql("""
                        insert into growth_plan (user_id, quiz_slug, attempt_id, parts, status, start_on, opens_on, created_at)
                        values (:u, 'intimacy', 1, 'PURSUE', 'ACTIVE', :d, :d, :t)""")
                .param("u", v.userId()).param("d", days[0]).param("t", times.nowUtc()).update();
        long plan = db.sql("select id from growth_plan where user_id = :u").param("u", v.userId()).query(Long.class).single();
        for (int i = 0; i < days.length; i++) {
            db.sql("insert into growth_plan_day (plan_id, day_no, state, done_on) values (:p, :n, :s, :d)")
                    .param("p", plan).param("n", i + 1).param("s", i == days.length - 1 ? "SKIPPED" : "DONE").param("d", days[i]).update();
        }
    }

    @Test
    void countsOnlyMyOwnRecordsInsideTheRange() {
        var me = user();
        var other = user();
        var today = times.today();
        mood(me, today, 3);
        mood(me, today.minusDays(6), 1);
        mood(me, today.minusDays(7), 0);
        mood(me, today.minusDays(29), 4);
        mood(me, today.minusDays(30), 4);
        note(me, 1);
        note(me, 10);
        practice(me, today.minusDays(20), today.minusDays(6), today.minusDays(5));
        quizzes.submit("intimacy", me, Collections.nCopies(16, 0), null, Lang.ZH_HANS);
        mood(other, today.minusDays(1), 2);
        note(other, 1);
        practice(other, today.minusDays(1), today);

        var week = api.recap(me, 7, Lang.ZH_HANS);
        assertThat(week.days()).hasSize(7);
        assertThat(week.days().getFirst()).isEqualTo(new RecapController.Day(today.minusDays(6).toString(), 1, true));
        assertThat(week.days().get(1)).isEqualTo(new RecapController.Day(today.minusDays(5).toString(), null, false));
        assertThat(week.days().getLast()).isEqualTo(new RecapController.Day(today.toString(), 3, false));
        assertThat(week.recorded()).isEqualTo(2);
        assertThat(week.practised()).isEqualTo(1);
        assertThat(week.skipped()).isEqualTo(1);
        assertThat(week.notes()).isEqualTo(1);
        assertThat(week.quizzes()).singleElement().satisfies(q -> assertThat(q.slug()).isEqualTo("intimacy"));
        assertThat(week.next()).isEqualTo(RecapController.Next.PLAN);
        assertThat(week.toString()).doesNotContain("不该出现");

        var month = api.recap(me, 30, Lang.JA);
        assertThat(month.days()).hasSize(30);
        assertThat(month.recorded()).isEqualTo(4);
        assertThat(month.practised()).isEqualTo(2);
        assertThat(month.notes()).isEqualTo(2);
        assertThat(month.cards().days()).isEqualTo(30);
    }

    @Test
    void anEmptyRecapSuggestsRecordingAndIgnoresHowTheMoodWas() {
        var me = user();
        var empty = api.recap(me, 7, Lang.EN);
        assertThat(empty.recorded() + empty.notes() + empty.practised() + empty.asked() + empty.cards().cards()).isZero();
        assertThat(empty.next()).isEqualTo(RecapController.Next.MOOD);
        mood(me, times.today(), 0);
        assertThat(api.recap(me, 7, Lang.EN).next()).isEqualTo(RecapController.Next.PORTRAIT);
    }

    @Test
    void needsAnAccountAndAKnownRange() {
        assertThatThrownBy(() -> api.recap(new Viewer(null, "device"), 7, Lang.EN)).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> api.recap(user(), 365, Lang.EN)).isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("DAYS_INVALID"));
    }
}
