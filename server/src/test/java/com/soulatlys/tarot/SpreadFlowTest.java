package com.soulatlys.tarot;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.TestClock;
import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.privacy.PrivacyService;
import com.soulatlys.tarot.SpreadService.Place;
import java.time.Duration;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

/** 塔罗牌阵：一个周期一副牌、会员和解锁次数、逆位、历史和回顾 */
@SpringBootTest(properties = "app.stage=4")
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class SpreadFlowTest {

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired SpreadService spreads;
    @Autowired ContentService content;
    @Autowired PrivacyService privacy;
    @Autowired JdbcClient db;
    @Autowired MockMvc mvc;

    private static final Lang ZH = Lang.ZH_HANS;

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

    private Viewer member() {
        var v = user();
        db.sql("insert into spread_access (user_id, starts_at, ends_at) values (:u, :s, :e)").param("u", v.userId())
                .param("s", times.nowUtc()).param("e", times.nowUtc().plusDays(800)).update();
        return v;
    }

    private SpreadService.View draw(Viewer v, String code) {
        return spreads.draw(v, code, "FULL", true, null, ZH);
    }

    private static String err(Runnable run) {
        try {
            run.run();
        } catch (com.soulatlys.common.ApiException e) {
            return e.code();
        }
        throw new AssertionError("应当返回业务错误");
    }

    private static List<String> codes(SpreadService.View v) {
        return v.places().stream().map(p -> p.card().code() + p.reversed()).toList();
    }

    private void on(LocalDate day) {
        clock.advance(Duration.between(times.nowUtc(), Times.tokyoStartUtc(day).plusHours(12)));
    }

    @Test
    void guestsSeeSamplesInFourLanguagesButCannotDraw() throws Exception {
        for (var lang : Lang.values()) {
            mvc.perform(get("/api/tarot/spreads").header("Accept-Language", lang.tag())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(12)).andExpect(jsonPath("$[0].code").value("NOW")).andExpect(jsonPath("$[0].id").isEmpty());
            for (var s : Spread.values()) {
                var v = spreads.view(new Viewer(null, "guest-1"), s.name().toLowerCase(), lang);
                assertThat(v.sample()).isTrue();
                assertThat(v.eligible()).isFalse();
                assertThat(v.places()).hasSize(s.size()).allSatisfy(p -> {
                    assertThat(p.name()).isNotBlank();
                    assertThat(p.ask()).isNotBlank();
                    assertThat(p.text()).isNotBlank();
                });
                assertThat(codes(v)).doesNotHaveDuplicates();
                assertThat(String.join("", v.combo())).isNotBlank().doesNotContain("{").doesNotContain("}");
            }
        }
        mvc.perform(get("/api/tarot/spreads/now")).andExpect(jsonPath("$.places[0].card.number").value(17));
        mvc.perform(post("/api/tarot/spreads/now").contentType(MediaType.APPLICATION_JSON).content("{\"deck\":\"FULL\",\"reversals\":true}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/tarot/spreads/nothing")).andExpect(status().isNotFound());
        mvc.perform(get("/api/tarot/draws")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/tarot/archive")).andExpect(status().isUnauthorized());
    }

    @Test
    void oneSetPerPeriodAndItStaysReadable() {
        var v = member();
        var one = draw(v, "NOW");
        assertThat(one.sample()).isFalse();
        assertThat(codes(one)).hasSize(3).doesNotHaveDuplicates();
        // 换选项、换语言都还是同一副
        assertThat(spreads.draw(v, "NOW", "MAJOR", false, "再来一次", ZH)).isEqualTo(one);
        assertThat(codes(spreads.view(v, "NOW", Lang.JA))).isEqualTo(codes(one));
        // 会员到期，抽过的不收回，也不能再抽别的
        db.sql("update spread_access set ends_at = :t where user_id = :u").param("t", times.nowUtc()).param("u", v.userId()).update();
        assertThat(spreads.view(v, "NOW", ZH)).isEqualTo(one);
        assertThat(err(() -> draw(v, "TIME"))).isEqualTo("UNLOCK_REQUIRED");
        clock.advance(Duration.ofDays(1));
        assertThat(spreads.view(v, "NOW", ZH)).matches(s -> s.sample() && !s.eligible());
        assertThat(spreads.past(v, one.id(), ZH)).isEqualTo(one);
        assertThat(err(() -> spreads.past(user(), one.id(), ZH))).isEqualTo("DRAW_NOT_FOUND");
    }

    @Test
    void weekAndYearKeepTheirOwnPeriods() {
        on(LocalDate.of(2028, 12, 27)); // 星期三
        var v = member();
        var week = draw(v, "WEEK");
        assertThat(week.start()).isEqualTo("2028-12-25");
        assertThat(week.end()).isEqualTo("2028-12-31");
        assertThat(week.places()).extracting(Place::name).startsWith("星期一").endsWith("星期日").hasSize(7);
        var year = draw(v, "YEAR");
        assertThat(year.start()).isEqualTo("2028-12-01");
        assertThat(year.end()).isEqualTo("2029-11-30");
        assertThat(year.places()).extracting(Place::name).startsWith("十二月", "一月").endsWith("十一月").hasSize(12);
        on(LocalDate.of(2029, 1, 1)); // 下一个星期一
        assertThat(spreads.view(v, "WEEK", ZH).sample()).isTrue();
        assertThat(spreads.view(v, "YEAR", ZH).id()).isEqualTo(year.id());
        on(LocalDate.of(2029, 11, 30));
        assertThat(spreads.view(v, "YEAR", ZH).id()).isEqualTo(year.id());
        on(LocalDate.of(2029, 12, 1));
        assertThat(spreads.view(v, "YEAR", ZH).sample()).isTrue();
        assertThat(codes(draw(v, "YEAR"))).isNotEqualTo(codes(year));
    }

    @Test
    void deckAndReversalChoicesAreKept() {
        int reversed = 0;
        var numbers = new HashSet<Integer>();
        for (int i = 0; i < 12; i++) {
            var v = member();
            var full = draw(v, "CELTIC");
            for (var p : full.places()) {
                numbers.add(p.card().number());
                if (!p.reversed()) {
                    assertThat(p.turn()).isNull();
                    continue;
                }
                reversed++;
                assertThat(p.text()).isEqualTo(content.tarot(ZH).get(p.card().number()).watch());
                assertThat(p.turn()).isNotBlank().isNotEqualTo(p.text());
            }
            var majors = spreads.draw(v, "SELF", "MAJOR", false, null, ZH);
            assertThat(majors.deck()).isEqualTo("MAJOR");
            assertThat(majors.places()).allMatch(p -> p.card().number() < 22 && !p.reversed());
        }
        assertThat(reversed).isBetween(20, 65);
        assertThat(numbers).anyMatch(n -> n >= 22).hasSizeGreaterThan(50);
        assertThat(err(() -> spreads.draw(member(), "NOW", "HALF", true, null, ZH))).isEqualTo("DECK_INVALID");
    }

    @Test
    void crisisWordsStopTheDrawWithoutUsingACredit() {
        var v = user();
        db.sql("""
                        insert into unlock_grant (user_id, item, target, via, uses, used, revoked, created_at, expires_at)
                        values (:u, 'SPREAD', '', 'AD', 1, 0, false, :now, :end)""")
                .param("u", v.userId()).param("now", times.nowUtc()).param("end", times.nowUtc().plusHours(24)).update();
        assertThat(err(() -> spreads.draw(v, "LOVE", "FULL", true, "我不想活了", ZH))).isEqualTo("HELP");
        assertThat(err(() -> spreads.draw(v, "LOVE", "FULL", true, "长".repeat(201), ZH))).isEqualTo("QUESTION_TOO_LONG");
        assertThat(spreads.view(v, "LOVE", ZH).eligible()).isTrue();
        assertThat(spreads.draw(v, "LOVE", "FULL", true, "  要不要先联系？ ", ZH).question()).isEqualTo("要不要先联系？");
        // 一次解锁只能抽一个牌阵
        assertThat(err(() -> draw(v, "CRUSH"))).isEqualTo("UNLOCK_REQUIRED");
    }

    @Test
    void historyArchiveAndClearing() {
        var v = member();
        var love = spreads.draw(v, "LOVE", "FULL", true, "要不要先联系？", ZH);
        var self = draw(v, "SELF");
        assertThat(spreads.history(v, ZH)).extracting(SpreadService.Past::code).containsExactly("SELF", "LOVE");
        assertThat(spreads.history(v, ZH).getLast()).matches(p -> p.question().equals("要不要先联系？") && p.cards().size() == 3);
        db.sql("insert into tarot_saved (user_id, tokyo_date, card_code) values (:u, :d, :c)").param("u", v.userId())
                .param("d", times.today()).param("c", self.places().getFirst().card().code()).update();
        var a = spreads.archive(v, 30, ZH);
        assertThat(a.cards()).isEqualTo(10);
        assertThat(a.suits().values().stream().mapToInt(n -> n).sum()).isEqualTo(10);
        assertThat(a.topics()).containsEntry("LOVE", 1).containsEntry("SELF", 1).containsEntry("DAILY", 1);
        assertThat(a.top()).isNotEmpty().allMatch(c -> c.times() > 1);
        assertThat(err(() -> spreads.archive(v, 31, ZH))).isEqualTo("DAYS_INVALID");

        spreads.delete(user(), love.id());
        assertThat(spreads.history(v, ZH)).hasSize(2);
        spreads.delete(v, love.id());
        assertThat(spreads.history(v, ZH)).hasSize(1);
        assertThat(privacy.clear(v.userId(), "RECORDS")).isEqualTo(2);
        assertThat(spreads.history(v, ZH)).isEmpty();
    }

    /** 删记录、清空记录都不能换来重抽，也不会再用掉一次解锁 */
    @Test
    void deletingTheRecordDoesNotAllowAnotherDraw() {
        on(LocalDate.of(2028, 12, 27)); // 星期三
        var v = user();
        for (int i = 0; i < 4; i++) {
            db.sql("""
                            insert into unlock_grant (user_id, item, target, via, uses, used, revoked, created_at, expires_at)
                            values (:u, 'SPREAD', '', 'PAID', 1, 0, false, :now, :end)""")
                    .param("u", v.userId()).param("now", times.nowUtc()).param("end", times.nowUtc().plusDays(900)).update();
        }
        var day = draw(v, "NOW");
        var week = draw(v, "WEEK");
        var year = draw(v, "YEAR");
        spreads.delete(v, day.id());
        spreads.delete(v, week.id());
        assertThat(privacy.clear(v.userId(), "RECORDS")).isEqualTo(1);
        assertThat(err(() -> spreads.past(v, year.id(), ZH))).isEqualTo("DRAW_NOT_FOUND");

        for (String code : List.of("NOW", "WEEK", "YEAR")) {
            assertThat(err(() -> spreads.draw(v, code, "MAJOR", false, null, ZH))).isEqualTo("SPREAD_USED");
        }
        assertThat(used(v)).isEqualTo(3);
        assertThat(spreads.view(v, "NOW", ZH)).matches(s -> s.sample() && !s.eligible() && s.next().equals("2028-12-28"));
        assertThat(spreads.view(v, "WEEK", ZH).next()).isEqualTo("2029-01-01");
        assertThat(spreads.view(v, "YEAR", ZH).next()).isEqualTo("2029-12-01");
        assertThat(spreads.list(v, ZH)).filteredOn(SpreadService.Brief::used).extracting(SpreadService.Brief::code).containsExactlyInAnyOrder("NOW", "WEEK", "YEAR");
        // 没抽过的牌阵不受影响
        assertThat(spreads.view(v, "LOVE", ZH)).matches(s -> s.eligible() && s.next() == null);

        // 到了下一个周期就能抽，过期的标记会清掉
        on(LocalDate.of(2028, 12, 28));
        spreads.purgeUses();
        assertThat(db.sql("select spread from spread_use where user_id = :u").param("u", v.userId()).query(String.class).list()).containsExactlyInAnyOrder("WEEK", "YEAR");
        assertThat(draw(v, "NOW").sample()).isFalse();
        assertThat(used(v)).isEqualTo(4);
        assertThat(err(() -> draw(v, "WEEK"))).isEqualTo("SPREAD_USED");
    }

    private int used(Viewer v) {
        return db.sql("select coalesce(sum(used), 0) from unlock_grant where user_id = :u").param("u", v.userId()).query(Integer.class).single();
    }
}
