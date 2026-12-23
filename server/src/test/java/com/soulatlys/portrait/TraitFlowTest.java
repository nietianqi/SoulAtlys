package com.soulatlys.portrait;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.portrait.TraitService.Trait;
import com.soulatlys.portrait.TraitService.Traits;
import com.soulatlys.privacy.PrivacyService;
import com.soulatlys.quiz.QuizService;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 画像里的特点：来自最近一次作答、带依据、可以换说法和收起来 */
@SpringBootTest
class TraitFlowTest {

    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired TraitService traits;
    @Autowired TraitController api;
    @Autowired QuizService quizzes;
    @Autowired ContentService content;
    @Autowired PrivacyService privacy;
    @Autowired JdbcClient db;

    private static final Lang ZH = Lang.ZH_HANS;

    private Viewer user() {
        return new Viewer(users.save(new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc())).getId(), null);
    }

    /** 情境测评：前 first 题选第一个做法，其余选第二个 */
    private void take(Viewer v, String slug, String key, String other, int first) {
        var q = content.quiz(slug, ZH).orElseThrow();
        var answers = IntStream.range(0, q.questions().size()).mapToObj(i -> {
            var labels = q.questions().get(i).options().stream().map(o -> o.behavior()).toList();
            return labels.indexOf(i < first ? key : other);
        }).toList();
        quizzes.submit(slug, v, answers, null, ZH);
    }

    private static List<Trait> all(Traits t) {
        return t.groups().stream().flatMap(g -> g.traits().stream()).toList();
    }

    @Test
    void everyTraitComesWithItsEvidenceAndFollowsTheLatestAttempt() {
        var v = user();
        assertThat(traits.get(v, ZH).groups()).isEmpty();
        take(v, "intimacy", "PURSUE", "WAIT", 10);
        var t = traits.get(v, ZH);
        assertThat(t.groups()).singleElement().satisfies(g -> assertThat(g.group()).isEqualTo("RELATION"));
        var one = all(t).getFirst();
        assertThat(one.id()).isEqualTo("intimacy.PURSUE");
        assertThat(one.evidence().count()).isEqualTo(10);
        assertThat(one.evidence().total()).isEqualTo(16);
        assertThat(one.evidence().observation()).isNotBlank();
        // 重做以后按新的来
        take(v, "intimacy", "PURSUE", "WAIT", 3);
        assertThat(all(traits.get(v, ZH))).extracting(Trait::id).containsExactly("intimacy.WAIT");
        assertThat(all(traits.get(v, Lang.EN)).getFirst().text()).isEqualTo("Gives the other person room first");
    }

    @Test
    void scaledQuizzesOnlyShowTheEnds() {
        var v = user();
        var q = content.quiz("big-five", ZH).orElseThrow();
        // 外向性全选最高，其他都居中
        var answers = q.questions().stream().map(x -> !x.behavior().equals("E") ? 2 : Boolean.TRUE.equals(x.reverse()) ? 0 : 4).toList();
        quizzes.submit("big-five", v, answers, null, ZH);
        assertThat(all(traits.get(v, ZH))).singleElement().satisfies(x -> {
            assertThat(x.id()).isEqualTo("big-five.E.HIGH");
            assertThat(x.evidence().score()).isEqualTo(5.0);
            assertThat(x.evidence().position()).isNotBlank();
        });
    }

    @Test
    void ownWordsAndHidingBelongToTheUser() {
        var v = user();
        take(v, "boundaries", "DIRECT", "EXPLORE", 12);
        var named = traits.change(v, "boundaries.DIRECT", false, " 做不到就说 ", ZH);
        assertThat(all(named).getFirst().text()).isEqualTo("做不到就说");
        assertThat(all(named).getFirst().original()).isEqualTo("做不到时会直说");
        var gone = traits.change(v, "boundaries.DIRECT", true, "做不到就说", ZH);
        assertThat(all(gone)).isEmpty();
        assertThat(gone.hidden()).singleElement().satisfies(x -> assertThat(x.text()).isEqualTo("做不到就说"));
        var back = traits.change(v, "boundaries.DIRECT", false, "", ZH);
        assertThat(all(back).getFirst().original()).isNull();
        assertThat(db.sql("select count(*) from portrait_note where user_id = :u").param("u", v.userId()).query(Long.class).single()).isZero();
        assertThat(err(() -> traits.change(v, "GOAL", false, "x", ZH))).isEqualTo("TRAIT_INVALID");
        assertThat(err(() -> traits.change(v, "boundaries.DIRECT", false, "长".repeat(31), ZH))).isEqualTo("NOTE_TOO_LONG");
        assertThat(err(() -> traits.get(new Viewer(null, "guest"), ZH))).isEqualTo("LOGIN_REQUIRED");
    }

    @Test
    void theGoalIsPrivateAndClearedWithQuizData() {
        var v = user();
        assertThat(api.goal(v, new TraitController.GoalRequest("早点说出需要"), ZH).crisis()).isFalse();
        assertThat(traits.get(v, ZH).goal()).isEqualTo("早点说出需要");
        assertThat(api.goal(v, new TraitController.GoalRequest("我不想活了"), ZH).crisis()).isTrue();
        assertThat(new TraitController.GoalRequest("秘密").toString()).doesNotContain("秘密");
        privacy.clear(v.userId(), "QUIZZES");
        assertThat(traits.get(v, ZH).goal()).isNull();
    }

    private static String err(Runnable run) {
        try {
            run.run();
            return null;
        } catch (ApiException e) {
            return e.code();
        }
    }
}
