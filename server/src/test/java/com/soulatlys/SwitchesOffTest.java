package com.soulatlys;

import static com.soulatlys.ServicesFlowTest.err;
import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.community.CommunityService;
import com.soulatlys.community.CommunityService.NewComment;
import com.soulatlys.community.CommunityService.NewPost;
import com.soulatlys.community.CommunityService.Profile;
import com.soulatlys.community.CompanionService;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.ops.OpsController;
import com.soulatlys.privacy.PrivacyController;
import com.soulatlys.quiz.QuizReviewController;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizStudy;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 暂缓的功能关着时（正式环境的默认值）：不能新开始，留下的内容仍能撤回和删除，社区其他部分照常 */
@SpringBootTest(properties = {"app.switch.companions=false", "app.switch.community-stats=false", "app.switch.study=false"})
class SwitchesOffTest {

    private static final String CLOSED = "FEATURE_CLOSED";

    @Autowired CommunityService community;
    @Autowired CompanionService companions;
    @Autowired OpsController ops;
    @Autowired QuizReviewController reviews;
    @Autowired QuizService quizzes;
    @Autowired QuizStudy study;
    @Autowired PrivacyController privacy;
    @Autowired ContentService content;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired JdbcClient db;

    private Viewer user(String roles) {
        var u = new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc());
        u.setRoles(roles);
        var v = new Viewer(users.save(u).getId(), null);
        community.saveProfile(v, new Profile("用户" + v.userId(), "moon", true));
        return v;
    }

    @Test
    void companionsAreClosedButTheRestOfTheCommunityWorks() {
        var staff = user("SUPPORT,MODERATOR,EDITOR");
        var helper = user("");
        var author = user("");
        var form = new CompanionService.Application(Map.of("LISTEN", "B", "ADVICE", "C", "DANGER", "A", "CONTACT", "C", "LIMIT", "B"),
                List.of("zh-Hans"), List.of("LIFE_CHANGE"), "我也一个人在日本，想陪陪刚来的人");
        assertThat(err(() -> companions.apply(helper.userId(), form))).isEqualTo(CLOSED);
        assertThat(err(() -> ops.companions(staff))).isEqualTo(CLOSED);
        assertThat(err(() -> ops.stats(staff))).isEqualTo(CLOSED);
        assertThat(ops.waiting(staff, null)).isNotNull();

        // 开着时留下的陪伴者：不再显示身份，也不能领取，可以退出
        var now = times.nowUtc();
        db.sql("""
                        insert into companion (user_id, status, langs, topics, intro, available, trained_at, applied_at)
                        values (:u, 'ACTIVE', 'zh-Hans', 'LIFE_CHANGE', '我也一个人在日本', true, :t, :t)""").param("u", helper.userId()).param("t", now).update();
        long id = community.create(author, new NewPost(UUID.randomUUID().toString(), "JAPAN_LIFE", "HELP", "LISTEN", "zh-Hans", "想听听大家的经验",
                "第一次一个人看病，有点害怕", List.of("LIFE_CHANGE"), null, null, null, false, null, null, false, null), Lang.ZH_HANS).id();
        db.sql("insert into post_claim (post_id, user_id, claimed_at, until_at) values (:p, :u, :t, :e)")
                .param("p", id).param("u", helper.userId()).param("t", now).param("e", now.plusHours(2)).update();
        assertThat(err(() -> companions.desk(helper.userId()))).isEqualTo(CLOSED);
        assertThat(err(() -> companions.claim(helper.userId(), id))).isEqualTo(CLOSED);
        assertThat(community.detail(author, id, Lang.ZH_HANS).companion()).isFalse();
        assertThat(community.comment(helper, id, new NewComment("可以先打电话问问要带什么", null, false)).role()).isEqualTo("USER");
        assertThat(community.detail(author, id, Lang.ZH_HANS).care()).isEqualTo("ANSWERED");
        companions.leave(helper.userId());
        assertThat(companions.me(helper.userId())).isNull();
    }

    @Test
    void noNewConsentIsCollectedButOldConsentCanBeTakenBack() {
        var me = user("");
        var q = content.quiz("belonging", Lang.JA).orElseThrow();
        long id = quizzes.submit("belonging", me, Collections.nCopies(q.questions().size(), 1), q.version(), Lang.JA).attemptId();
        assertThat(err(() -> study.agree(id, me, true, Lang.JA))).isEqualTo(CLOSED);
        assertThat(privacy.permits(me, Lang.JA).study()).isEmpty();
        assertThat(err(() -> reviews.study(user("EDITOR"), Lang.JA))).isEqualTo(CLOSED);

        db.sql("update quiz_attempt set study_at = :t, study_lang = 'ja' where id = :id").param("t", times.nowUtc()).param("id", id).update();
        assertThat(privacy.permits(me, Lang.JA).study()).hasSize(1);
        study.agree(id, me, false, Lang.JA);
        assertThat(privacy.permits(me, Lang.JA).study()).isEmpty();
    }
}
