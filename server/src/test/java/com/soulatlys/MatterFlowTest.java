package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.common.Times;
import com.soulatlys.matter.MatterService;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 问一件事、问后续、首页回看和自动记下。 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class MatterFlowTest {

    @Autowired MockMvc mvc;
    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired MatterService matters;
    @Autowired JdbcClient db;

    private final JsonMapper json = JsonMapper.builder().build();

    /** 停在东京时间上午 9 点，拨到 19 点之前不会发提醒 */
    @BeforeEach
    void morning() {
        clock.freeze();
        var tokyo = clock.instant().atZone(Times.TOKYO);
        clock.advance(Duration.between(tokyo, tokyo.toLocalDate().plusDays(1).atTime(9, 0).atZone(Times.TOKYO)));
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    @Test
    void aGuestDrawsOneCardPerMatterWithoutSpendingTheDailyCard() throws Exception {
        String key = UUID.randomUUID().toString();
        String guest = UUID.randomUUID().toString();
        JsonNode first = read(guest(guest, post("/api/matters/draw"), "{\"key\":\"" + key + "\",\"scene\":\"JOB\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.reading.reading").isNotEmpty()).andExpect(jsonPath("$.reading.question").isNotEmpty()));
        // 刷新、重试和换场景都还是这张牌
        for (String scene : List.of("JOB", "STUDY", "CRUSH", "UNSURE")) {
            guest(guest, post("/api/matters/draw"), "{\"key\":\"" + key + "\",\"scene\":\"" + scene + "\"}")
                    .andExpect(jsonPath("$.reading.card.code").value(code(first)));
        }
        mvc.perform(get("/api/tarot/daily").header("X-Client-Id", guest)).andExpect(jsonPath("$.code").value("NOT_DRAWN"));

        // 登录后保存的还是同一张；没有登录不能保存
        String body = "{\"key\":\"" + key + "\",\"scene\":\"JOB\",\"question\":\" 要不要换组 \",\"askIn\":3}";
        guest(guest, post("/api/matters"), body).andExpect(status().isUnauthorized());
        String me = login();
        JsonNode saved = read(send(me, post("/api/matters"), body).andExpect(status().isOk())
                .andExpect(jsonPath("$.crisis").value(false))
                .andExpect(jsonPath("$.matter.question").value("要不要换组"))
                .andExpect(jsonPath("$.matter.askOn").value(times.today().plusDays(3).toString())));
        assertThat(saved.at("/matter/draws/0/reading/card/code").asString()).isEqualTo(code(first));
        // 重试不会多出一条
        send(me, post("/api/matters"), body).andExpect(jsonPath("$.matter.id").value(id(saved)));
        mvc.perform(get("/api/matters").header("Authorization", me)).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].code").value(code(first)));

        // 别人看不到，也动不了
        String other = login();
        mvc.perform(get("/api/matters/" + id(saved)).header("Authorization", other)).andExpect(status().isNotFound());
        send(other, post("/api/matters/" + id(saved) + "/answers"), "{\"rev\":0,\"outcome\":\"OVER\"}").andExpect(status().isNotFound());
        mvc.perform(delete("/api/matters/" + id(saved)).header("Authorization", other)).andExpect(status().isNotFound());
    }

    @Test
    void differentMattersAreNotTheSameCard() throws Exception {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 12; i++) {
            seen.add(code(read(guest("g", post("/api/matters/draw"), "{\"key\":\"" + UUID.randomUUID() + "\",\"scene\":\"PEOPLE\"}"))));
        }
        assertThat(seen).hasSizeGreaterThan(3);
    }

    @Test
    void requestsAreCheckedAndCrisisWordsAreFlagged() throws Exception {
        String me = login();
        String key = UUID.randomUUID().toString();
        send(me, post("/api/matters"), "{\"scene\":\"JOB\"}").andExpect(jsonPath("$.code").value("KEY_INVALID"));
        send(me, post("/api/matters"), "{\"key\":\"" + key + "\"}").andExpect(jsonPath("$.code").value("SCENE_INVALID"));
        send(me, post("/api/matters"), "{\"key\":\"" + key + "\",\"scene\":\"JOB\",\"askIn\":31}").andExpect(jsonPath("$.code").value("ASK_DAYS_INVALID"));
        send(me, post("/api/matters"), "{\"key\":\"" + key + "\",\"scene\":\"JOB\",\"question\":\"" + "长".repeat(201) + "\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("TEXT_TOO_LONG"));
        mvc.perform(get("/api/matters").header("Authorization", me)).andExpect(jsonPath("$.length()").value(0));
        send(me, post("/api/matters"), "{\"key\":\"" + key + "\",\"scene\":\"UNSURE\",\"question\":\"我不想活了\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.crisis").value(true));
    }

    @Test
    void anotherCardNeedsNewProgressAndIsNeverOneAlreadySeen() throws Exception {
        String me = login();
        JsonNode m = save(me, "CONFLICT", 3);
        long id = id(m);
        send(me, post("/api/matters/" + id + "/draw"), "{\"rev\":" + rev(m) + "}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MATTER_NO_NEWS"));

        // 当天就说有进展，也要等到第二天
        m = read(answer(me, m, "BETTER", ",\"askIn\":3").andExpect(jsonPath("$.matter.canDraw").value(false))
                .andExpect(jsonPath("$.matter.drewToday").value(true)));
        clock.advance(Duration.ofDays(1));
        mvc.perform(get("/api/matters/" + id).header("Authorization", me)).andExpect(jsonPath("$.canDraw").value(true));

        Set<String> seen = new HashSet<>(List.of(m.at("/matter/draws/0/reading/card/code").asString()));
        JsonNode now = read(send(me, post("/api/matters/" + id + "/draw"), "{\"rev\":" + rev(m) + "}").andExpect(status().isOk())
                .andExpect(jsonPath("$.draws.length()").value(2))
                .andExpect(jsonPath("$.draws[0].answers[0].outcome").value("BETTER"))
                .andExpect(jsonPath("$.canDraw").value(false)));
        assertThat(seen.add(now.at("/draws/1/reading/card/code").asString())).isTrue();
        // 旧页面再点一次不会多抽
        send(me, post("/api/matters/" + id + "/draw"), "{\"rev\":" + rev(m) + "}").andExpect(jsonPath("$.code").value("MATTER_CONFLICT"));

        // 没变化时不能再抽
        clock.advance(Duration.ofDays(2));
        send(me, post("/api/matters/" + id + "/answers"), "{\"rev\":" + now.get("rev").asInt() + ",\"outcome\":\"SAME\"}")
                .andExpect(jsonPath("$.matter.canDraw").value(false)).andExpect(jsonPath("$.matter.askOn").doesNotExist());
    }

    @Test
    void homeAsksAboutOneThingAtATimeAndOverClosesIt() throws Exception {
        String me = login();
        send(me, post("/api/tarot/daily"), "{}").andExpect(status().isOk());
        JsonNode later = save(me, "JOB", 2), first = save(me, "TOGETHER", 1);
        back(me).andExpect(jsonPath("$.matter").doesNotExist()).andExpect(jsonPath("$.yesterday").doesNotExist());

        clock.advance(Duration.ofDays(2));
        send(me, post("/api/tarot/daily"), "{}").andExpect(status().isOk());
        clock.advance(Duration.ofDays(1));
        // 约好的事优先，最早约的先问，这时不提昨天的牌
        back(me).andExpect(jsonPath("$.matter.id").value(id(first))).andExpect(jsonPath("$.yesterday").doesNotExist());
        answer(me, first, "OVER", ",\"note\":\"说开了\",\"askIn\":3").andExpect(jsonPath("$.matter.status").value("DONE"))
                .andExpect(jsonPath("$.matter.askOn").doesNotExist()).andExpect(jsonPath("$.matter.draws[0].answers[0].note").value("说开了"));
        answer(me, read(mvc.perform(get("/api/matters/" + id(first)).header("Authorization", me))), "SAME", "")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MATTER_DONE"));
        back(me).andExpect(jsonPath("$.matter.id").value(id(later)));
        // 不想再被问
        send(me, put("/api/matters/" + id(later) + "/ask"), "{\"askIn\":null}").andExpect(jsonPath("$.askOn").doesNotExist());
        back(me).andExpect(jsonPath("$.matter").doesNotExist()).andExpect(jsonPath("$.yesterday.card.name").isNotEmpty());
    }

    @Test
    void theReminderIsSentOnceInTheEveningAndNeverShowsWhatWasWritten() throws Exception {
        String me = login();
        long asked = id(save(me, "PEOPLE", 3));
        JsonNode answered = save(me, "JOB", 3);
        clock.advance(Duration.ofDays(3));
        matters.sendDue();
        assertThat(reminders(me)).isEmpty();
        answer(me, answered, "OVER", "");

        clock.advance(Duration.ofHours(10).plusMinutes(1));
        matters.sendDue();
        matters.sendDue();
        var sent = reminders(me);
        assertThat(sent).hasSize(1);
        assertThat(sent.getFirst().get("link").asString()).isEqualTo("/ask/" + asked);
        assertThat(sent.getFirst().toString()).doesNotContain("写下的事");

        // 再约一次，到时再提醒一次
        send(me, put("/api/matters/" + asked + "/ask"), "{\"askIn\":7,\"mail\":true}").andExpect(jsonPath("$.askMail").value(true));
        matters.sendDue();
        assertThat(reminders(me)).hasSize(1);
        clock.advance(Duration.ofDays(7));
        matters.sendDue();
        assertThat(reminders(me)).hasSize(2);
    }

    @Test
    void yesterdaysCardIsAskedAboutForOneDayOnly() throws Exception {
        String guest = UUID.randomUUID().toString();
        String day = times.today().toString();
        JsonNode drawn = read(guest(guest, post("/api/tarot/daily"), "{}"));
        guest(guest, post("/api/readings/echo"), "{\"date\":\"" + day + "\",\"echo\":true}").andExpect(jsonPath("$.code").value("ECHO_EXPIRED"));
        clock.advance(Duration.ofDays(1));
        mvc.perform(get("/api/readings/back").header("X-Client-Id", guest)).andExpect(jsonPath("$.yesterday.date").value(day))
                .andExpect(jsonPath("$.yesterday.card.code").value(drawn.at("/card/code").asString()));
        guest(guest, post("/api/readings/echo"), "{\"date\":\"" + day + "\",\"echo\":false}").andExpect(status().isOk());
        mvc.perform(get("/api/readings/back").header("X-Client-Id", guest)).andExpect(jsonPath("$.yesterday").doesNotExist());
        clock.advance(Duration.ofDays(1));
        guest(guest, post("/api/readings/echo"), "{\"date\":\"" + day + "\",\"echo\":true}").andExpect(status().isConflict());
    }

    @Test
    void cardsAreKeptByThemselvesOnlyAfterTheUserSaysSo() throws Exception {
        String me = login();
        mvc.perform(get("/api/readings/keep").header("Authorization", me)).andExpect(jsonPath("$.keep").doesNotExist());
        send(me, post("/api/tarot/daily"), "{}");
        calendar(me).andExpect(jsonPath("$.days.length()").value(0));
        send(me, put("/api/readings/keep"), "{\"keep\":true}").andExpect(jsonPath("$.keep").value(true));

        clock.advance(Duration.ofDays(1));
        String day = times.today().toString();
        send(me, post("/api/tarot/daily"), "{}");
        send(me, post("/api/tarot/daily"), "{\"theme\":\"LOVE\"}").andExpect(status().isOk());
        assertThat(db.sql("select count(*) from tarot_saved where tokyo_date = :d").param("d", times.today()).query(Long.class).single()).isEqualTo(1);
        clock.advance(Duration.ofDays(1));
        send(me, post("/api/readings/echo"), "{\"date\":\"" + day + "\",\"echo\":true}").andExpect(status().isOk());
        mvc.perform(get("/api/tarot/calendar?month=" + day.substring(0, 7)).header("Authorization", me)).andExpect(jsonPath("$.days[0].echo").value(true));

        send(me, put("/api/readings/keep"), "{\"keep\":false}");
        send(me, post("/api/tarot/daily"), "{}");
        assertThat(db.sql("select count(*) from tarot_saved where tokyo_date = :d").param("d", times.today()).query(Long.class).single()).isZero();
        mvc.perform(get("/api/readings/keep")).andExpect(status().isUnauthorized());
    }

    @Test
    void mattersAreCountedExportedClearedAndGoneAfterClosing() throws Exception {
        String me = login(), other = login();
        JsonNode m = save(me, "LETGO", 3);
        answer(me, m, "HARDER", ",\"note\":\"还是会想起\"");
        save(other, "LETGO", 3);
        mvc.perform(get("/api/privacy").header("Authorization", me)).andExpect(jsonPath("$.counts.RECORDS").value(1));

        String code = read(send(me, post("/api/privacy/exports"), "{\"reauth\":\"" + reauth(me) + "\",\"scopes\":[\"RECORDS\"]}")).get("code").asString();
        JsonNode file = read(mvc.perform(get("/api/privacy/exports/" + code).header("Authorization", me)));
        assertThat(file.at("/matters").size()).isEqualTo(1);
        assertThat(file.at("/matters/0/question").asString()).isEqualTo("写下的事");
        assertThat(file.at("/matterCards").size()).isEqualTo(1);
        assertThat(file.at("/matterAnswers/0/note").asString()).isEqualTo("还是会想起");

        mvc.perform(delete("/api/privacy/data/RECORDS").header("Authorization", me)).andExpect(jsonPath("$.deleted").value(1));
        mvc.perform(get("/api/matters").header("Authorization", me)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/matters").header("Authorization", other)).andExpect(jsonPath("$.length()").value(1));

        long id = id(save(me, "LETGO", 3));
        send(me, post("/api/privacy/closure"), "{\"reauth\":\"" + reauth(me) + "\"}").andExpect(status().isOk());
        assertThat(db.sql("select count(*) from matter where id = :i").param("i", id).query(Long.class).single()).isZero();
        assertThat(db.sql("select count(*) from matter_card where matter_id = :i").param("i", id).query(Long.class).single()).isZero();
    }

    @Test
    void crisisSurvivesReloadAndPreventsRedrawTomorrow() throws Exception {
        String me = login();
        var m = save(me, "JOB", 3);
        var saved = read(answer(me, m, "HARDER", ",\"note\":\"我不想活了\",\"askIn\":3")
                .andExpect(jsonPath("$.crisis").value(true)));
        clock.advance(Duration.ofDays(1));
        mvc.perform(get("/api/matters/" + id(saved)).header("Authorization", me))
                .andExpect(jsonPath("$.crisis").value(true))
                .andExpect(jsonPath("$.canDraw").value(false))
                .andExpect(jsonPath("$.askOn").doesNotExist());
        send(me, post("/api/matters/" + id(saved) + "/draw"), "{\"rev\":" + rev(saved) + "}")
                .andExpect(status().isConflict());
    }

    @Test
    void exportUsesAnswerDateInsteadOfDateOfQuestion() throws Exception {
        String me = login();
        var question = save(me, "JOB", 3);
        var day = times.today();
        clock.advance(Duration.ofDays(1));
        answer(me, question, "SAME", ",\"note\":\"今天才写的\"").andExpect(status().isOk());
        for (int n=0; n<2; n++) {
            var date = day.plusDays(n);
            String req = "{\"reauth\":\"" + reauth(me) + "\",\"scopes\":[\"RECORDS\"],\"from\":\"" + date + "\",\"to\":\"" + date + "\"}";
            String code = read(send(me, post("/api/privacy/exports"), req).andExpect(status().isOk())).get("code").asString();
            var file = read(mvc.perform(get("/api/privacy/exports/" + code).header("Authorization", me)));
            assertThat(file.at("/matterCards").size()).isEqualTo(1-n);
            assertThat(file.at("/matterAnswers").size()).isEqualTo(n);
            clock.advance(Duration.ofMinutes(2));
        }
    }

    // ---------- 小工具 ----------

    private JsonNode save(String me, String scene, int askIn) throws Exception {
        return read(send(me, post("/api/matters"), "{\"key\":\"" + UUID.randomUUID() + "\",\"scene\":\"" + scene
                + "\",\"question\":\"写下的事\",\"askIn\":" + askIn + "}").andExpect(status().isOk()));
    }

    private ResultActions answer(String me, JsonNode m, String outcome, String more) throws Exception {
        return send(me, post("/api/matters/" + id(m) + "/answers"), "{\"rev\":" + rev(m) + ",\"outcome\":\"" + outcome + "\"" + more + "}");
    }

    private List<JsonNode> reminders(String me) throws Exception {
        List<JsonNode> out = new ArrayList<>();
        read(mvc.perform(get("/api/notifications").header("Authorization", me))).get("items")
                .forEach(n -> { if ("MATTER_FOLLOWUP".equals(n.get("kind").asString())) out.add(n); });
        return out;
    }

    private ResultActions back(String me) throws Exception {
        return mvc.perform(get("/api/readings/back").header("Authorization", me)).andExpect(status().isOk());
    }

    private ResultActions calendar(String me) throws Exception {
        return mvc.perform(get("/api/tarot/calendar").header("Authorization", me));
    }

    private static JsonNode inner(JsonNode m) {
        return m.has("matter") ? m.get("matter") : m;
    }

    private static long id(JsonNode m) {
        return inner(m).get("id").asLong();
    }

    private static int rev(JsonNode m) {
        return inner(m).get("rev").asInt();
    }

    private static String code(JsonNode draw) {
        return draw.at("/reading/card/code").asString();
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
    }

    private ResultActions send(String auth, MockHttpServletRequestBuilder req, String body) throws Exception {
        return mvc.perform(req.header("Authorization", auth).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions guest(String client, MockHttpServletRequestBuilder req, String body) throws Exception {
        return mvc.perform(req.header("X-Client-Id", client).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private String reauth(String me) throws Exception {
        String code = read(mvc.perform(post("/api/privacy/reauth/start").header("Authorization", me))).get("devCode").asString();
        return read(send(me, post("/api/privacy/reauth"), "{\"code\":\"" + code + "\"}")).get("token").asString();
    }

    private String login() throws Exception {
        String email = "mat-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        String code = read(mvc.perform(post("/api/auth/email/start").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}")))
                .get("devCode").asString();
        return "Bearer " + read(mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"acceptTerms\":true}")).andExpect(status().isOk())).get("token").asString();
    }
}
