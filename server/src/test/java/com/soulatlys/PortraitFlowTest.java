package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 我的画像、登录时带上游客结果、推荐下一套。 */
@SpringBootTest
@AutoConfigureMockMvc
class PortraitFlowTest {

    /** 情境测评 16 题：前 9 题选第一项，后 7 题选第二项 */
    private static final List<Integer> CHOICES = IntStream.range(0, 16).mapToObj(i -> i < 9 ? 0 : 1).toList();

    @Autowired MockMvc mvc;
    @Autowired ContentService content;
    @Autowired JdbcClient db;

    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void aGuestResultMovesIntoTheAccountOnSignIn() throws Exception {
        String device = UUID.randomUUID().toString();
        long id = submit(null, device, "conflict-style", same("conflict-style", 4)).get("attemptId").asLong();
        assertThat(answers(id)).isNull();
        String me = login();
        String body = claim(id, same("conflict-style", 4));

        mvc.perform(post("/api/quiz-attempts/claim").header("X-Client-Id", device).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        // 重试结果相同
        for (int i = 0; i < 2; i++) {
            send(me, device, body).andExpect(status().isOk())
                    .andExpect(jsonPath("$.claimed.length()").value(1))
                    .andExpect(jsonPath("$.claimed[0].attemptId").value(id))
                    .andExpect(jsonPath("$.claimed[0].slug").value("conflict-style"));
        }
        // 之后和登录时做的没有区别：能重看、进画像、进记录，设备编号不再留着
        mvc.perform(get("/api/quiz-attempts/" + id).header("Authorization", me)).andExpect(status().isOk())
                .andExpect(jsonPath("$.saved").value(true)).andExpect(jsonPath("$.basis.length()").value(35));
        mvc.perform(get("/api/quizzes/conflict-style/attempts").header("Authorization", me)).andExpect(jsonPath("$.attempts.length()").value(1));
        portrait(me, "zh-Hans").andExpect(jsonPath("$.seen").value(1));
        assertThat(db.sql("select count(*) from quiz_attempt where id=:id and client_id is null").param("id", id).query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void onlyTheSameDeviceWithTheSameAnswersCanClaim() throws Exception {
        String device = UUID.randomUUID().toString();
        long id = submit(null, device, "intimacy", CHOICES).get("attemptId").asLong();
        String me = login();
        String right = claim(id, CHOICES);

        // 换设备、答案对不上、少一题、选项越界、编号不存在，都跳过，不报错也不占用
        send(me, UUID.randomUUID().toString(), right).andExpect(status().isOk()).andExpect(jsonPath("$.claimed").isEmpty());
        send(me, null, right).andExpect(jsonPath("$.claimed").isEmpty());
        send(me, device, claim(id, Collections.nCopies(16, 2))).andExpect(jsonPath("$.claimed").isEmpty());
        send(me, device, claim(id, CHOICES.subList(0, 15))).andExpect(jsonPath("$.claimed").isEmpty());
        send(me, device, claim(id, Collections.nCopies(16, 9))).andExpect(jsonPath("$.claimed").isEmpty());
        send(me, device, claim(999_999_999L, CHOICES)).andExpect(jsonPath("$.claimed").isEmpty());
        send(me, device, "{\"items\":[null]}").andExpect(status().isBadRequest());
        portrait(me, "zh-Hans").andExpect(jsonPath("$.seen").value(0));

        send(me, device, right).andExpect(jsonPath("$.claimed.length()").value(1));
        // 已经是别人的，不能再领走
        String other = login();
        send(other, device, right).andExpect(jsonPath("$.claimed").isEmpty());
        portrait(other, "zh-Hans").andExpect(jsonPath("$.seen").value(0));
        portrait(me, "zh-Hans").andExpect(jsonPath("$.seen").value(1));
    }

    @Test
    void thePortraitShowsTheLatestResultOfEachQuiz() throws Exception {
        String me = login();
        mvc.perform(get("/api/portrait")).andExpect(status().isUnauthorized());
        JsonNode empty = read(portrait(me, "zh-Hans").andExpect(jsonPath("$.seen").value(0)).andExpect(jsonPath("$.total").value(7))
                .andExpect(jsonPath("$.next.slug").value("intimacy")).andExpect(jsonPath("$.next.note").isNotEmpty()));
        assertThat(quizzes(empty)).hasSize(13).allMatch(q -> q.get("latest").isNull() && !q.get("adds").asString().isBlank());

        submit(me, null, "intimacy", Collections.nCopies(16, 2));
        long last = submit(me, null, "intimacy", CHOICES).get("attemptId").asLong();
        JsonNode love = quiz(read(portrait(me, "zh-Hans")), "intimacy").get("latest");
        assertThat(love.get("attemptId").asLong()).isEqualTo(last);
        assertThat(love.get("times").asInt()).isEqualTo(2);
        assertThat(love.get("observation").asString()).isEqualTo("在关系里感到不确定时，你倾向于马上问清楚。");
        // 没选过的做法不列
        assertThat(love.get("traits")).hasSize(2);
        assertThat(love.at("/traits/0/label").asString()).isEqualTo("先追问");
        assertThat(love.at("/traits/0/count").asInt()).isEqualTo(9);
        assertThat(love.at("/traits/0/score").isNull()).isTrue();

        // 换语言只换文字；都居中的维度测评不硬说突出
        submit(me, null, "big-five", same("big-five", 2));
        JsonNode en = read(portrait(me, "en").andExpect(jsonPath("$.seen").value(2)));
        assertThat(quiz(en, "intimacy").at("/latest/traits/0/label").asString()).isEqualTo("Ask right away");
        JsonNode five = quiz(en, "big-five").get("latest");
        assertThat(five.get("traits")).isEmpty();
        assertThat(five.get("observation").asString()).isEqualTo(content.quiz("big-five", Lang.EN).orElseThrow().balanced().observation());

        // 只看高分的测评最多列三项，并带上所在的一档
        submit(me, null, "career-interest", same("career-interest", 4));
        JsonNode job = quiz(read(portrait(me, "zh-Hans")), "career-interest").get("latest");
        assertThat(job.get("traits")).hasSize(3).allMatch(t -> t.get("score").asDouble() == 5.0 && !t.get("position").asString().isBlank());

        // 删掉最近一次，就回到上一次
        mvc.perform(delete("/api/quiz-attempts/" + last).header("Authorization", me)).andExpect(status().isNoContent());
        love = quiz(read(portrait(me, "zh-Hans")), "intimacy").get("latest");
        assertThat(love.get("times").asInt()).isEqualTo(1);
        assertThat(love.at("/traits/0/label").asString()).isEqualTo("先等待");
    }

    @Test
    void anOutdatedResultIsKeptButNotExplained() throws Exception {
        String me = login();
        long id = submit(me, null, "attachment", same("attachment", 4)).get("attemptId").asLong();
        db.sql("update quiz_attempt set quiz_version='v1' where id=:id").param("id", id).update();
        JsonNode old = quiz(read(portrait(me, "zh-Hans").andExpect(jsonPath("$.seen").value(1))), "attachment").get("latest");
        assertThat(old.get("outdated").asBoolean()).isTrue();
        assertThat(old.get("observation").isNull()).isTrue();
        assertThat(old.get("traits")).isEmpty();
    }

    @Test
    void theNextQuizIsAlwaysOneNotDoneYet() throws Exception {
        String me = login();
        // 结果页先推荐同方向的；画像先推荐还没看过的方向
        JsonNode r = submit(me, null, "intimacy", CHOICES);
        assertThat(r.at("/next/slug").asString()).isEqualTo("attachment");
        assertThat(r.at("/next/note").asString()).isEqualTo(content.quiz("attachment", Lang.DEFAULT).orElseThrow().adds());
        portrait(me, "zh-Hans").andExpect(jsonPath("$.next.slug").value("boundaries"));

        Set<String> done = new HashSet<>(Set.of("intimacy"));
        String next = "attachment";
        while (next != null) {
            assertThat(done.add(next)).as("重复推荐了 " + next).isTrue();
            JsonNode n = submit(me, null, next, same(next, 0)).get("next");
            next = n.isNull() ? null : n.get("slug").asString();
        }
        assertThat(done).hasSize(13);
        portrait(me, "zh-Hans").andExpect(jsonPath("$.seen").value(7)).andExpect(jsonPath("$.next").doesNotExist());
    }

    private List<Integer> same(String slug, int choice) {
        return Collections.nCopies(content.quiz(slug, Lang.DEFAULT).orElseThrow().questions().size(), choice);
    }

    private JsonNode submit(String me, String device, String slug, List<Integer> answers) throws Exception {
        var req = post("/api/quizzes/" + slug + "/attempts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"answers\":" + answers + ",\"attemptKey\":\"" + UUID.randomUUID() + "\"}");
        if (me != null) req.header("Authorization", me);
        if (device != null) req.header("X-Client-Id", device);
        return read(mvc.perform(req).andExpect(status().isOk()));
    }

    private static String claim(long id, List<Integer> answers) {
        return "{\"items\":[{\"id\":" + id + ",\"answers\":" + answers + "}]}";
    }

    private ResultActions send(String me, String device, String body) throws Exception {
        MockHttpServletRequestBuilder req = post("/api/quiz-attempts/claim").header("Authorization", me).contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(device == null ? req : req.header("X-Client-Id", device));
    }

    private ResultActions portrait(String me, String lang) throws Exception {
        return mvc.perform(get("/api/portrait").header("Authorization", me).header("Accept-Language", lang)).andExpect(status().isOk());
    }

    private static List<JsonNode> quizzes(JsonNode portrait) {
        List<JsonNode> out = new ArrayList<>();
        portrait.get("areas").forEach(a -> a.get("quizzes").forEach(out::add));
        return out;
    }

    private static JsonNode quiz(JsonNode portrait, String slug) {
        return quizzes(portrait).stream().filter(q -> q.get("slug").asString().equals(slug)).findFirst().orElseThrow();
    }

    private String answers(long id) {
        return db.sql("select answers from quiz_attempt where id=:id").param("id", id).query((r, n) -> java.util.Optional.ofNullable(r.getString(1))).single().orElse(null);
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String login() throws Exception {
        String email = "por-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        String code = read(mvc.perform(post("/api/auth/email/start").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}")))
                .get("devCode").asString();
        return "Bearer " + read(mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"acceptTerms\":true}")).andExpect(status().isOk())).get("token").asString();
    }
}
