package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.common.Times;
import com.soulatlys.journal.JournalService;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 记录、回顾、提醒和情绪日历，对照 PRD F03 的验收用例 T03-1 至 T03-6。 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class RecordsFlowTest {

    @Autowired MockMvc mvc;
    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired JournalService journal;

    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void freeze() {
        clock.freeze();
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    @Test
    void feelingOnlyIsSavedAndJoinsPendingOnceANextStepIsAdded() throws Exception {
        String me = login();
        // 只有空白不能保存
        send(me, post("/api/entries"), "{\"fact\":\"   \",\"feeling\":\"\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("ENTRY_EMPTY"));

        // T03-1：只有感受也能保存，但不进待回顾
        JsonNode created = read(send(me, post("/api/entries"), "{\"clientKey\":\"k-1\",\"feeling\":\"有点委屈\",\"topic\":\"LOVE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entry.pending").value(false))
                .andExpect(jsonPath("$.entry.topic").value("LOVE")));
        long id = created.at("/entry/id").asLong();
        int rev = created.at("/entry/rev").asInt();

        // 同一次保存重试（同一个 clientKey）不会多出一条
        send(me, post("/api/entries"), "{\"clientKey\":\"k-1\",\"feeling\":\"有点委屈\"}")
                .andExpect(jsonPath("$.entry.id").value(id));
        mvc.perform(get("/api/entries").header("Authorization", me)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/entries/pending").header("Authorization", me)).andExpect(jsonPath("$.length()").value(0));

        // 追加下一步后，同一条记录进入待回顾，时间线记一笔
        JsonNode updated = read(send(me, put("/api/entries/" + id),
                        "{\"rev\":" + rev + ",\"feeling\":\"有点委屈\",\"topic\":\"LOVE\",\"nextStep\":\"周末约个时间聊聊\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entry.pending").value(true)));
        mvc.perform(get("/api/entries/pending").header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(id));
        mvc.perform(get("/api/entries/" + id).header("Authorization", me))
                .andExpect(jsonPath("$.events.length()").value(1))
                .andExpect(jsonPath("$.events[0].kind").value("STEP"));

        // 另一台设备还拿着旧版本：提示冲突，不静默覆盖
        send(me, put("/api/entries/" + id), "{\"rev\":" + rev + ",\"feeling\":\"旧设备上的内容\"}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ENTRY_CONFLICT"));
        mvc.perform(get("/api/entries/" + id).header("Authorization", me))
                .andExpect(jsonPath("$.entry.feeling").value("有点委屈"))
                .andExpect(jsonPath("$.entry.rev").value(updated.at("/entry/rev").asInt()));

        // 别人看不到，也改不了
        String other = login();
        mvc.perform(get("/api/entries/" + id).header("Authorization", other)).andExpect(status().isNotFound());
        send(other, post("/api/entries/" + id + "/reviews"), "{\"rev\":0,\"outcome\":\"TRIED\"}").andExpect(status().isNotFound());
    }

    @Test
    void notYetCountsAsAReviewButNotAsATryAndChangingKeepsTheOldStepInTheTimeline() throws Exception {
        String me = login();
        JsonNode e = read(send(me, post("/api/entries"), "{\"fact\":\"同事临时改班\",\"nextStep\":\"先问清最晚何时要答复\"}"));
        long id = e.at("/entry/id").asLong();

        // T03-5：选“还没试”，回顾加一、已尝试不变，仍在待回顾
        JsonNode r1 = read(send(me, post("/api/entries/" + id + "/reviews"), "{\"rev\":" + e.at("/entry/rev").asInt() + ",\"outcome\":\"NOT_YET\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entry.reviews").value(1))
                .andExpect(jsonPath("$.entry.tried").value(0))
                .andExpect(jsonPath("$.entry.pending").value(true)));
        // 重复提交（还拿着旧版本）只保留一条
        send(me, post("/api/entries/" + id + "/reviews"), "{\"rev\":" + e.at("/entry/rev").asInt() + ",\"outcome\":\"NOT_YET\"}")
                .andExpect(status().isConflict());

        int rev = r1.at("/entry/rev").asInt();
        send(me, post("/api/entries/" + id + "/reviews"), "{\"rev\":" + rev + ",\"outcome\":\"CHANGED\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("STEP_REQUIRED"));
        JsonNode r2 = read(send(me, post("/api/entries/" + id + "/reviews"),
                        "{\"rev\":" + rev + ",\"outcome\":\"CHANGED\",\"nextStep\":\"下次当场说明自己的安排\",\"note\":\"上次没机会问\"}")
                .andExpect(jsonPath("$.entry.nextStep").value("下次当场说明自己的安排"))
                .andExpect(jsonPath("$.entry.pending").value(true))
                .andExpect(jsonPath("$.entry.reviews").value(2)));

        JsonNode r3 = read(send(me, post("/api/entries/" + id + "/reviews"), "{\"rev\":" + r2.at("/entry/rev").asInt() + ",\"outcome\":\"TRIED\"}")
                .andExpect(jsonPath("$.entry.pending").value(false))
                .andExpect(jsonPath("$.entry.tried").value(1))
                .andExpect(jsonPath("$.entry.reviews").value(3)));
        // 试过之后没有待回顾的下一步了
        send(me, post("/api/entries/" + id + "/reviews"), "{\"rev\":" + r3.at("/entry/rev").asInt() + ",\"outcome\":\"TRIED\"}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("NOT_PENDING"));

        // 时间线新的在前：试过了、新的一步、换个办法（带着原来的那一步）、还没试、最初的一步
        JsonNode detail = read(mvc.perform(get("/api/entries/" + id).header("Authorization", me)));
        List<String> kinds = new ArrayList<>();
        detail.get("events").forEach(n -> kinds.add(n.get("kind").asString()));
        assertThat(kinds).containsExactly("TRIED", "STEP", "CHANGED", "NOT_YET", "STEP");
        assertThat(detail.at("/events/2/step").asString()).isEqualTo("先问清最晚何时要答复");
        assertThat(detail.at("/events/2/note").asString()).isEqualTo("上次没机会问");

        // 结束后可以重新打开
        mvc.perform(post("/api/entries/" + id + "/end").header("Authorization", me)).andExpect(jsonPath("$.status").value("ENDED"));
        mvc.perform(post("/api/entries/" + id + "/reopen").header("Authorization", me)).andExpect(jsonPath("$.status").value("OPEN"));
    }

    @Test
    void reminderIsSentOnceWithoutContentAndNotAfterTheRecordEnds() throws Exception {
        String me = login();
        String inThreeDays = Instant.now(clock).plus(Duration.ofDays(3)).toString();

        // 没写下一步不能设提醒；时间要在现在之后
        send(me, post("/api/entries"), "{\"feeling\":\"累\",\"remindAt\":\"" + inThreeDays + "\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("REMIND_NEEDS_STEP"));
        send(me, post("/api/entries"), "{\"nextStep\":\"早点睡\",\"remindAt\":\"" + Instant.now(clock).minusSeconds(60) + "\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("REMIND_INVALID"));

        long kept = read(send(me, post("/api/entries"),
                        "{\"title\":\"睡眠\",\"nextStep\":\"十一点前放下手机\",\"remindAt\":\"" + inThreeDays + "\",\"remindMail\":true}")
                .andExpect(jsonPath("$.entry.remindAt").value(inThreeDays))
                .andExpect(jsonPath("$.entry.remindMail").value(true))).at("/entry/id").asLong();
        long ended = read(send(me, post("/api/entries"), "{\"nextStep\":\"给妈妈打电话\",\"remindAt\":\"" + inThreeDays + "\"}"))
                .at("/entry/id").asLong();
        // T03-2：在另一台设备结束了，原来的提醒不再发送
        mvc.perform(post("/api/entries/" + ended + "/end").header("Authorization", me))
                .andExpect(jsonPath("$.remindAt").doesNotExist());

        // 还差一小时，不能提前发
        clock.advance(Duration.ofDays(3).minusHours(1));
        journal.sendDueReminders();
        mvc.perform(get("/api/entries/" + kept).header("Authorization", me)).andExpect(jsonPath("$.entry.remindAt").value(inThreeDays));

        clock.advance(Duration.ofMinutes(61));
        journal.sendDueReminders();
        journal.sendDueReminders();

        // T03-4：只收到一条提醒，不含记录内容，点开回到这条记录
        JsonNode inbox = read(mvc.perform(get("/api/notifications").header("Authorization", me)));
        List<JsonNode> reminders = new ArrayList<>();
        inbox.get("items").forEach(n -> { if ("REVIEW_REMINDER".equals(n.get("kind").asString())) reminders.add(n); });
        assertThat(reminders).hasSize(1);
        assertThat(reminders.get(0).get("link").asString()).isEqualTo("/journal/" + kept);
        assertThat(reminders.get(0).get("params").size()).isZero();
        assertThat(inbox.toString()).doesNotContain("十一点前放下手机").doesNotContain("睡眠");

        // 提醒发出后清空，待回顾仍在
        mvc.perform(get("/api/entries/" + kept).header("Authorization", me))
                .andExpect(jsonPath("$.entry.remindAt").doesNotExist())
                .andExpect(jsonPath("$.entry.pending").value(true));
    }

    @Test
    void moodCalendarKeepsOneValuePerDayAndDeletingARecordRemovesItsActions() throws Exception {
        String me = login();
        String today = times.today().toString();
        String month = times.today().withDayOfMonth(1).toString();
        String monthEnd = times.today().withDayOfMonth(times.today().lengthOfMonth()).toString();

        // T03-6：同一天改两次，只留最后的值
        send(me, put("/api/moods/" + today), "{\"mood\":1}").andExpect(status().isOk());
        send(me, put("/api/moods/" + today), "{\"mood\":3,\"note\":\"  和朋友吃了饭  \"}")
                .andExpect(jsonPath("$.day.note").value("和朋友吃了饭"));
        mvc.perform(get("/api/moods").param("from", month).param("to", monthEnd).header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].date").value(today))
                .andExpect(jsonPath("$[0].mood").value(3));
        // 不能提前记，不能超出 0–4
        send(me, put("/api/moods/" + times.today().plusDays(1)), "{\"mood\":2}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MOOD_DATE_INVALID"));
        send(me, put("/api/moods/" + today), "{\"mood\":5}").andExpect(status().isBadRequest());
        // 别人看不到
        String other = login();
        mvc.perform(get("/api/moods").param("from", month).param("to", monthEnd).header("Authorization", other))
                .andExpect(jsonPath("$.length()").value(0));

        // 时间线里有今天写下的一步，按主题筛选
        long id = read(send(me, post("/api/entries"), "{\"topic\":\"WORK\",\"nextStep\":\"周一先列出本周最重要的三件事\"}")).at("/entry/id").asLong();
        mvc.perform(get("/api/timeline").param("from", today).param("to", today).header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].kind").value("STEP"))
                .andExpect(jsonPath("$[0].entryId").value(id));
        mvc.perform(get("/api/timeline").param("from", today).param("to", today).param("topic", "LOVE").header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(0));

        // 删除情绪后这一天是“未记录”；删除记录后时间线里它的行动立即移除
        mvc.perform(delete("/api/moods/" + today).header("Authorization", me)).andExpect(status().isNoContent());
        mvc.perform(get("/api/moods").param("from", month).param("to", monthEnd).header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(delete("/api/entries/" + id).header("Authorization", me)).andExpect(status().isNoContent());
        mvc.perform(get("/api/timeline").param("from", today).param("to", today).header("Authorization", me))
                .andExpect(jsonPath("$.length()").value(0));
    }

    // ---------- 工具 ----------

    private ResultActions send(String bearer, MockHttpServletRequestBuilder req, String body) throws Exception {
        return mvc.perform(req.header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private String login() throws Exception {
        String email = "rec-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        var start = mvc.perform(post("/api/auth/email/start").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}"))
                .andReturn();
        String code = json.readTree(start.getResponse().getContentAsString()).get("devCode").asString();
        var verified = mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"acceptTerms\":true}"))
                .andExpect(status().isOk())
                .andReturn();
        return "Bearer " + json.readTree(verified.getResponse().getContentAsString()).get("token").asString();
    }
}
