package com.soulatlys.pair;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Json;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.pair.PairService.Level;
import com.soulatlys.pair.PairService.Pair;
import com.soulatlys.pair.PairService.Relation;
import com.soulatlys.pair.PairService.State;
import com.soulatlys.privacy.PrivacyService;
import java.time.Duration;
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

/** 双人测评：邀请、各自作答、都同意才有报告、收回、退出、清空 */
@SpringBootTest
@Import(TestClock.Config.class)
class PairFlowTest {

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired PairService pairs;
    @Autowired PrivacyService privacy;
    @Autowired JdbcClient db;

    private static final Lang ZH = Lang.ZH_HANS;
    /** 全选第一个和全选最后一个（最后三题只有四个选项，取 0 和 2） */
    private static final List<Integer> FIRST = Collections.nCopies(18, 0);
    private static final List<Integer> LAST = Collections.nCopies(18, 2);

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

    private static String err(Runnable run) {
        try {
            run.run();
            return null;
        } catch (ApiException e) {
            return e.code();
        }
    }

    private long told(Viewer v, String kind) {
        return db.sql("select count(*) from notification where user_id = :u and kind = :k").param("u", v.userId()).param("k", kind).query(Long.class).single();
    }

    @Test
    void theReportNeedsBothAnswersAndBothConsents() {
        var a = user();
        var b = user();
        var mine = pairs.create(a, Relation.PARTNER, " 小林 ", FIRST, ZH);
        assertThat(mine.state()).isEqualTo(State.INVITED);
        assertThat(mine.myName()).isEqualTo("小林");
        // 自己的结果不用等对方
        assertThat(mine.mine()).hasSize(5).allMatch(s -> s.level() == Level.HIGH);
        assertThat(mine.report()).isNull();
        assertThat(err(() -> pairs.consent(a, mine.id(), true, ZH))).isEqualTo("PAIR_WAITING");

        var invite = pairs.invite(new Viewer(null, "guest"), mine.code(), ZH);
        assertThat(invite.name()).isEqualTo("小林");
        assertThat(invite.own()).isFalse();
        assertThat(pairs.invite(a, mine.code(), ZH).own()).isTrue();
        assertThat(err(() -> pairs.join(a, mine.code(), "x", LAST, true, ZH))).isEqualTo("PAIR_OWN");
        assertThat(err(() -> pairs.join(new Viewer(null, "guest"), mine.code(), "x", LAST, true, ZH))).isEqualTo("LOGIN_REQUIRED");

        var theirs = pairs.join(b, mine.code(), "阿森", LAST, true, ZH);
        assertThat(theirs.state()).isEqualTo(State.THEIRS);
        assertThat(theirs.report()).isNull();
        assertThat(theirs.code()).isNull();
        assertThat(told(a, "PAIR_ANSWERED")).isEqualTo(1);
        // 链接只能用一次
        assertThat(err(() -> pairs.invite(user(), mine.code(), ZH))).isEqualTo("PAIR_INVITE_INVALID");
        assertThat(err(() -> pairs.join(user(), mine.code(), "x", LAST, true, ZH))).isEqualTo("PAIR_INVITE_INVALID");

        assertThat(pairs.get(a, mine.id(), ZH).state()).isEqualTo(State.MINE);
        var ready = pairs.consent(a, mine.id(), true, ZH);
        assertThat(ready.state()).isEqualTo(State.READY);
        assertThat(ready.report().parts()).allMatch(p -> p.result().equals("DIFF") && !p.mine().equals(p.theirs()));
        assertThat(ready.report().care().same()).isFalse();
        // 给对方做的小事按对方的方式来，两边看到的正好相反
        var other = pairs.get(b, mine.id(), ZH).report();
        assertThat(other.care().give()).isEqualTo(ready.report().care().take());
        assertThat(other.parts().getFirst().mine()).isEqualTo(ready.report().parts().getFirst().theirs());
        assertThat(told(b, "PAIR_READY")).isEqualTo(1);
    }

    @Test
    void consentCanBeTakenBackAndTheOtherSideOnlySeesWaiting() {
        var a = user();
        var b = user();
        var p = joined(a, b);
        assertThat(pairs.consent(b, p.id(), false, ZH).report()).isNull();
        var seen = pairs.get(a, p.id(), ZH);
        assertThat(seen.report()).isNull();
        assertThat(seen.state()).isEqualTo(State.THEIRS);
        // 再同意时不重复提醒
        pairs.consent(a, p.id(), false, ZH);
        pairs.consent(b, p.id(), true, ZH);
        pairs.consent(a, p.id(), true, ZH);
        assertThat(told(b, "PAIR_READY")).isEqualTo(1);
        assertThat(pairs.get(a, p.id(), ZH).report()).isNotNull();
    }

    private Pair joined(Viewer a, Viewer b) {
        var p = pairs.create(a, Relation.FRIEND, "A", FIRST, ZH);
        pairs.join(b, p.code(), "B", FIRST, true, ZH);
        return pairs.consent(a, p.id(), true, ZH);
    }

    @Test
    void rawAnswersNeverLeaveTheServerAndStrangersSeeNothing() {
        var a = user();
        var b = user();
        var p = joined(a, b);
        assertThat(p.report().parts()).allMatch(x -> x.result().equals("HIGH"));
        assertThat(p.report().care().same()).isTrue();
        assertThat(Json.write(p)).doesNotContain("answers", "0,0,0");
        assertThat(err(() -> pairs.get(user(), p.id(), ZH))).isEqualTo("PAIR_NOT_FOUND");
        assertThat(err(() -> pairs.consent(user(), p.id(), false, ZH))).isEqualTo("PAIR_NOT_FOUND");
        assertThat(err(() -> pairs.delete(user(), p.id()))).isEqualTo("PAIR_NOT_FOUND");
    }

    @Test
    void theInviteExpiresAndCanBeRenewed() {
        var a = user();
        var p = pairs.create(a, Relation.SPOUSE, "A", FIRST, ZH);
        clock.advance(Duration.ofDays(15));
        assertThat(pairs.get(a, p.id(), ZH).state()).isEqualTo(State.EXPIRED);
        assertThat(err(() -> pairs.invite(user(), p.code(), ZH))).isEqualTo("PAIR_INVITE_INVALID");
        var fresh = pairs.renew(a, p.id(), ZH);
        assertThat(fresh.code()).isNotNull().isNotEqualTo(p.code());
        assertThat(pairs.invite(user(), fresh.code(), ZH).relation()).isEqualTo(Relation.SPOUSE);
        pairs.join(user(), fresh.code(), "B", LAST, false, ZH);
        assertThat(err(() -> pairs.renew(a, p.id(), ZH))).isEqualTo("PAIR_ANSWERED");
    }

    @Test
    void leavingRemovesOnlyTheLeaversPart() {
        var a = user();
        var b = user();
        var p = joined(a, b);
        pairs.delete(b, p.id());
        assertThat(err(() -> pairs.get(b, p.id(), ZH))).isEqualTo("PAIR_NOT_FOUND");
        var left = pairs.get(a, p.id(), ZH);
        assertThat(left.state()).isEqualTo(State.EXPIRED);
        assertThat(left.theirName()).isNull();
        assertThat(left.agreed()).isFalse();
        assertThat(db.sql("select count(*) from pair_test where id = :i and guest_answers is null").param("i", p.id()).query(Long.class).single()).isEqualTo(1);
        pairs.delete(a, p.id());
        assertThat(pairs.list(a)).isEmpty();
    }

    @Test
    void clearingQuizDataRemovesBothRoles() {
        var a = user();
        var b = user();
        joined(a, b);
        var asGuest = joined(b, a);
        assertThat(privacy.summary(a.userId()).counts().get("QUIZZES")).isEqualTo(2);
        assertThat(privacy.clear(a.userId(), "QUIZZES")).isEqualTo(2);
        assertThat(pairs.list(a)).isEmpty();
        // 对方发起的那份还在，只是没有我的部分了
        assertThat(pairs.list(b)).singleElement().satisfies(x -> {
            assertThat(x.id()).isEqualTo(asGuest.id());
            assertThat(x.state()).isEqualTo(State.EXPIRED);
        });
    }

    @Test
    void answersAndNamesAreChecked() {
        var a = user();
        assertThat(err(() -> pairs.create(a, null, "A", FIRST, ZH))).isEqualTo("RELATION_REQUIRED");
        assertThat(err(() -> pairs.create(a, Relation.FRIEND, " \n", FIRST, ZH))).isEqualTo("NAME_REQUIRED");
        assertThat(err(() -> pairs.create(a, Relation.FRIEND, "x".repeat(21), FIRST, ZH))).isEqualTo("NAME_TOO_LONG");
        assertThat(err(() -> pairs.create(a, Relation.FRIEND, "A", FIRST.subList(0, 17), ZH))).isEqualTo("ANSWERS_INVALID");
        // 普通题只有三个选项，最后三题有四个
        assertThat(err(() -> pairs.create(a, Relation.FRIEND, "A", Collections.nCopies(18, 3), ZH))).isEqualTo("ANSWERS_INVALID");
        for (int i = 0; i < PairService.MAX_OWN; i++) pairs.create(a, Relation.FRIEND, "A", FIRST, ZH);
        assertThat(err(() -> pairs.create(a, Relation.FRIEND, "A", FIRST, ZH))).isEqualTo("PAIR_TOO_MANY");
    }

    @Test
    void levelsAndResults() {
        assertThat(PairService.level(List.of(0, 2, 1), 0)).isEqualTo(Level.MID);
        assertThat(PairService.level(List.of(0, 1, 1), 0)).isEqualTo(Level.HIGH);
        assertThat(PairService.level(List.of(2, 1, 1), 0)).isEqualTo(Level.LOW);
        assertThat(PairService.result(Level.HIGH, Level.LOW)).isEqualTo("DIFF");
        assertThat(PairService.result(Level.MID, Level.LOW)).isEqualTo("MIX");
        assertThat(PairService.result(Level.MID, Level.MID)).isEqualTo("MIX");
        assertThat(PairService.care(List.of(1, 3, 3))).isEqualTo("CLOSE");
        assertThat(PairService.care(List.of(1, 1, 3))).isEqualTo("TIME");
        assertThat(PairService.care(List.of(2, 1, 3))).isEqualTo("HELP");
        for (var lang : Lang.values()) assertThat(pairs.questions(lang)).hasSize(18);
    }
}
