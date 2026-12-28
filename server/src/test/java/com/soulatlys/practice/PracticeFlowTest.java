package com.soulatlys.practice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.practice.PracticeController.DoneRequest;
import com.soulatlys.practice.PracticeController.Feeling;
import com.soulatlys.practice.PracticeController.Tally;
import com.soulatlys.privacy.PrivacyService;
import com.soulatlys.recap.RecapController;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** 练习做完以后的感觉：改选不多算，只看得到自己的，跟着隐私中心一起清空。 */
@SpringBootTest(properties = "app.stage=4")
@Import(TestClock.Config.class)
class PracticeFlowTest {

    @Autowired TestClock clock;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired PracticeController api;
    @Autowired RecapController recaps;
    @Autowired PrivacyService privacy;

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

    private Tally done(Viewer v, String practice, Feeling feeling) {
        return api.done(v, new DoneRequest(UUID.randomUUID().toString(), practice, feeling));
    }

    @Test
    void countsEachRoundOnceAndChangingTheAnswerReplacesIt() {
        var me = user();
        String key = UUID.randomUUID().toString();
        assertThat(api.done(me, new DoneRequest(key, "breathing", Feeling.WORSE))).isEqualTo(new Tally("breathing", 1, 0));
        assertThat(api.done(me, new DoneRequest(key, "breathing", Feeling.BETTER))).isEqualTo(new Tally("breathing", 1, 1));
        assertThat(done(me, "breathing", Feeling.SAME)).isEqualTo(new Tally("breathing", 2, 1));
        done(me, "grounding", Feeling.BETTER);
        // 别人用同一个编号也互不影响
        var other = user();
        assertThat(api.done(other, new DoneRequest(key, "breathing", Feeling.SAME))).isEqualTo(new Tally("breathing", 1, 0));
        assertThat(api.mine(me)).containsExactly(new Tally("breathing", 2, 1), new Tally("grounding", 1, 1));
        assertThat(api.mine(other)).containsExactly(new Tally("breathing", 1, 0));
    }

    @Test
    void cannotOverwriteAnotherPracticeByReusingItsKey() {
        var me = user();
        String key = UUID.randomUUID().toString();
        var original = api.done(me, new DoneRequest(key, "breathing", Feeling.BETTER));
        assertThatThrownBy(() -> api.done(me, new DoneRequest(key, "grounding", Feeling.WORSE)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("PRACTICE_KEY_CONFLICT"));
        assertThat(api.mine(me)).containsExactly(original);
    }

    @Test
    void theRecapOnlyCountsTheChosenDays() {
        var me = user();
        done(me, "thought-record", Feeling.BETTER);
        clock.advance(Duration.ofDays(10));
        done(me, "breathing", Feeling.SAME);
        assertThat(recaps.recap(me, 7, Lang.ZH_HANS).exercises()).containsExactly(new Tally("breathing", 1, 0));
        assertThat(recaps.recap(me, 30, Lang.ZH_HANS).exercises()).hasSize(2);
        assertThat(recaps.recap(user(), 30, Lang.ZH_HANS).exercises()).isEmpty();
    }

    @Test
    void clearingMoodsAlsoClearsThem() {
        var me = user();
        var other = user();
        done(me, "breathing", Feeling.BETTER);
        done(other, "breathing", Feeling.BETTER);
        assertThat(privacy.summary(me.userId()).counts()).containsEntry("MOODS", 1L);
        assertThat(privacy.clear(me.userId(), "MOODS")).isEqualTo(1);
        assertThat(api.mine(me)).isEmpty();
        assertThat(api.mine(other)).hasSize(1);
    }

    @Test
    void needsAnAccountAKnownExerciseAndStopsAfterFiftyADay() {
        assertThatThrownBy(() -> done(new Viewer(null, "device"), "breathing", Feeling.BETTER)).isInstanceOf(ApiException.class);
        var me = user();
        assertThatThrownBy(() -> done(me, "juggling", Feeling.BETTER)).isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("PRACTICE_INVALID"));
        String key = UUID.randomUUID().toString();
        var answer = new DoneRequest(key, "breathing", Feeling.SAME);
        api.done(me, answer);
        for (int i = 1; i < PracticeController.DAILY; i++) done(me, "breathing", Feeling.SAME);
        assertThat(api.done(me, answer).times()).isEqualTo(PracticeController.DAILY);
        assertThat(api.done(me, new DoneRequest(key, "breathing", Feeling.BETTER)).better()).isEqualTo(1);
        assertThatThrownBy(() -> done(me, "breathing", Feeling.SAME)).isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("BUSY"));
        clock.advance(Duration.ofDays(1));
        assertThat(done(me, "breathing", Feeling.SAME).times()).isEqualTo(PracticeController.DAILY + 1);
    }
}
