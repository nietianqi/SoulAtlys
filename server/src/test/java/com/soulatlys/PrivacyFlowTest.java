package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.talk.BookingService;
import com.soulatlys.talk.BookingService.LockRequest;
import com.soulatlys.talk.PaymentService;
import com.soulatlys.talk.PaymentService.Notice;
import com.soulatlys.talk.PaymentService.Result;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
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

/** 隐私中心：清空、重新验证、导出和注销，对照 PRD F13 的验收用例 T13-1、T13-4（M1 部分）。 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class PrivacyFlowTest {

    @Autowired MockMvc mvc;
    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired JdbcClient db;
    @Autowired ProviderService providers;
    @Autowired BookingService bookings;
    @Autowired PaymentService payments;

    private final JsonMapper json = JsonMapper.builder().build();

    private record Login(String email, String bearer) {}

    @BeforeEach
    void freeze() {
        clock.freeze();
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    @Test
    void summaryCountsOwnDataAndClearingACategoryOnlyTouchesThatCategory() throws Exception {
        var me = login();
        send(me, post("/api/entries"), "{\"feeling\":\"有点累\",\"nextStep\":\"早点睡\"}").andExpect(status().isOk());
        send(me, put("/api/moods/" + times.today()), "{\"mood\":2}").andExpect(status().isOk());
        var other = login();
        send(other, post("/api/entries"), "{\"feeling\":\"别人的记录\"}").andExpect(status().isOk());

        mvc.perform(get("/api/privacy").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.counts.RECORDS").value(1))
                .andExpect(jsonPath("$.counts.MOODS").value(1))
                .andExpect(jsonPath("$.birthday").value(false))
                .andExpect(jsonPath("$.shares.length()").value(0));

        mvc.perform(delete("/api/privacy/data/RECORDS").header("Authorization", me.bearer())).andExpect(jsonPath("$.deleted").value(1));
        mvc.perform(delete("/api/privacy/data/BOOKINGS").header("Authorization", me.bearer()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CATEGORY_INVALID"));
        mvc.perform(get("/api/privacy").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.counts.RECORDS").value(0))
                .andExpect(jsonPath("$.counts.MOODS").value(1));
        // 别人的记录不受影响
        mvc.perform(get("/api/entries").header("Authorization", other.bearer())).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/privacy")).andExpect(status().isUnauthorized());
    }

    @Test
    void exportNeedsReauthAndOnlyTheOwnerCanDownloadItBeforeItExpires() throws Exception {
        var me = login();
        send(me, post("/api/entries"), "{\"title\":\"排班\",\"feeling\":\"有点委屈\",\"nextStep\":\"周一先问清楚\"}");
        send(me, put("/api/moods/" + times.today()), "{\"mood\":3,\"note\":\"吃了好吃的\"}");

        String body = "{\"reauth\":\"%s\",\"scopes\":[\"RECORDS\",\"MOODS\"]}";
        send(me, post("/api/privacy/exports"), body.formatted("nope"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("REAUTH_REQUIRED"));
        send(me, post("/api/privacy/reauth"), "{\"code\":\"000000\"}").andExpect(status().isBadRequest());
        String reauth = reauth(me);
        send(me, post("/api/privacy/exports"), "{\"reauth\":\"" + reauth + "\",\"scopes\":[\"PASSWORDS\"]}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("SCOPES_INVALID"));
        String code = read(send(me, post("/api/privacy/exports"), body.formatted(reauth))
                        .andExpect(jsonPath("$.scopes.length()").value(2)))
                .get("code").asString();

        String file = mvc.perform(get("/api/privacy/exports/" + code).header("Authorization", me.bearer()))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        JsonNode data = json.readTree(file);
        assertThat(data.at("/account/email").asString()).isEqualTo(me.email());
        assertThat(data.at("/records/0/feeling").asString()).isEqualTo("有点委屈");
        assertThat(data.at("/records/0/nextStep").asString()).isEqualTo("周一先问清楚");
        assertThat(data.at("/recordActions/0/kind").asString()).isEqualTo("STEP");
        assertThat(data.at("/moods/0/note").asString()).isEqualTo("吃了好吃的");
        assertThat(data.has("quizzes")).isFalse();

        // T13-1：别人拿到链接也打不开
        var other = login();
        mvc.perform(get("/api/privacy/exports/" + code).header("Authorization", other.bearer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/privacy/exports/" + code)).andExpect(status().isUnauthorized());
        // 24 小时后失效
        clock.advance(Duration.ofHours(24).plusMinutes(1));
        mvc.perform(get("/api/privacy/exports/" + code).header("Authorization", me.bearer())).andExpect(status().isNotFound());
        // 重新验证的凭证 10 分钟后也失效
        send(me, post("/api/privacy/exports"), body.formatted(reauth)).andExpect(status().isForbidden());
    }

    @Test
    void closingRevokesSessionsAndExportsDeletesPrivateDataAndCanBeLookedUpByTicket() throws Exception {
        var me = login();
        send(me, post("/api/entries"), "{\"feeling\":\"要删掉的\"}");
        String reauth = reauth(me);
        String exportCode = read(send(me, post("/api/privacy/exports"), "{\"reauth\":\"" + reauth + "\",\"scopes\":[\"RECORDS\"]}")).get("code").asString();
        long userId = read(mvc.perform(get("/api/auth/me").header("Authorization", me.bearer()))).at("/user/id").asLong();

        mvc.perform(get("/api/privacy/closure").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.openItems.length()").value(0))
                .andExpect(jsonPath("$.blocked").value(false));
        send(me, post("/api/privacy/closure"), "{\"reauth\":\"wrong\"}").andExpect(status().isForbidden());
        String ticket = read(send(me, post("/api/privacy/closure"), "{\"reauth\":\"" + reauth(me) + "\"}")
                        .andExpect(jsonPath("$.status").value("DONE")))
                .get("ticket").asString();

        // T13-1：注销后旧会话和旧导出链接都不能用
        mvc.perform(get("/api/auth/me").header("Authorization", me.bearer())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/privacy/exports/" + exportCode).header("Authorization", me.bearer())).andExpect(status().isUnauthorized());
        assertThat(count("select count(*) from data_export where user_id = " + userId)).isZero();
        assertThat(count("select count(*) from journal_entry where user_id = " + userId)).isZero();
        assertThat(count("select count(*) from session_token where user_id = " + userId)).isZero();
        assertThat(db.sql("select email from app_user where id = :u").param("u", userId).query(String.class).single()).doesNotContain(me.email());

        // 同一邮箱再登录是一个新账号，旧记录不会回来
        var again = login(me.email());
        long newId = read(mvc.perform(get("/api/auth/me").header("Authorization", again.bearer()))).at("/user/id").asLong();
        assertThat(newId).isNotEqualTo(userId);
        mvc.perform(get("/api/entries").header("Authorization", again.bearer())).andExpect(jsonPath("$.length()").value(0));

        // 凭工单号和原邮箱查询：要先收验证码，邮箱不对查不到
        send(null, post("/api/privacy/closure/lookup"), lookup(ticket, me.email(), code(me.email())))
                .andExpect(jsonPath("$.status").value("DONE"));
        String stranger = "x" + UUID.randomUUID().toString().substring(0, 6) + "@example.com";
        send(null, post("/api/privacy/closure/lookup"), lookup(ticket, stranger, code(stranger)))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TICKET_NOT_FOUND"));
        send(null, post("/api/privacy/closure/lookup"), lookup(ticket, me.email(), "123456")).andExpect(status().isBadRequest());
    }

    @Test
    void closingWithAnUnfinishedBookingStaysProcessingUntilSupportFinishesIt() throws Exception {
        var me = login();
        long userId = read(mvc.perform(get("/api/auth/me").header("Authorization", me.bearer()))).at("/user/id").asLong();
        String booking = book(new Viewer(userId, null));
        send(me, put("/api/talk/bookings/" + booking + "/share"), "{\"text\":\"最近工作压力大\",\"version\":0}").andExpect(status().isOk());
        mvc.perform(get("/api/privacy").header("Authorization", me.bearer())).andExpect(jsonPath("$.shares[0].bookingCode").value(booking));

        mvc.perform(get("/api/privacy/closure").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.openItems[0].type").value("BOOKING"))
                .andExpect(jsonPath("$.openItems[0].code").value(booking))
                .andExpect(jsonPath("$.retained[0]").value("BOOKINGS"));
        String ticket = read(send(me, post("/api/privacy/closure"), "{\"reauth\":\"" + reauth(me) + "\"}")
                        .andExpect(jsonPath("$.status").value("PROCESSING")))
                .get("ticket").asString();
        // 预约和付款记录隔离保留，会谈分享立即撤回
        assertThat(count("select count(*) from booking where user_id = " + userId)).isEqualTo(1);
        assertThat(db.sql("select share_revoked from booking where code = :c").param("c", booking).query(Boolean.class).single()).isTrue();

        var staff = login();
        long staffId = read(mvc.perform(get("/api/auth/me").header("Authorization", staff.bearer()))).at("/user/id").asLong();
        mvc.perform(get("/api/ops/closures").header("Authorization", staff.bearer())).andExpect(status().isForbidden());
        db.sql("update app_user set roles = 'SUPPORT' where id = :u").param("u", staffId).update();
        mvc.perform(get("/api/ops/closures").header("Authorization", staff.bearer()))
                .andExpect(jsonPath("$[?(@.ticket == '" + ticket + "')]").exists());
        mvc.perform(post("/api/ops/closures/" + ticket + "/done").header("Authorization", staff.bearer())).andExpect(status().isNoContent());
        send(null, post("/api/privacy/closure/lookup"), lookup(ticket, me.email(), code(me.email()))).andExpect(jsonPath("$.status").value("DONE"));
    }

    // ---------- 工具 ----------

    private String book(Viewer v) {
        var owner = login(null);
        long ownerId;
        try {
            ownerId = read(mvc.perform(get("/api/auth/me").header("Authorization", owner.bearer()))).at("/user/id").asLong();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
        var today = times.today();
        long provider = providers.create(new NewProvider(ownerId, Kind.LISTENER, "测试倾听师", List.of("zh-Hans"), List.of(Mode.TEXT),
                List.of("LOVE"), Map.of("zh-Hans", "简介"), Map.of(), null, null, null, null, today.minusMonths(1), today.plusMonths(1), false));
        var start = times.nowUtc().truncatedTo(ChronoUnit.HOURS).plusDays(3);
        providers.publish(provider, List.of(start));
        long slot = db.sql("select id from service_slot where provider_id = :p and starts_at = :s").param("p", provider).param("s", start)
                .query(Long.class).single();
        var locked = bookings.lock(v, new LockRequest(slot, "zh-Hans", "TEXT", "LOVE", "DIRECT"));
        var pay = bookings.pay(v, locked.code(), "CARD");
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), pay.orderNo(), Result.SUCCEEDED, locked.price(), "JPY"));
        return locked.code();
    }

    private String reauth(Login me) throws Exception {
        String code = read(mvc.perform(post("/api/privacy/reauth/start").header("Authorization", me.bearer()))).get("devCode").asString();
        return read(send(me, post("/api/privacy/reauth"), "{\"code\":\"" + code + "\"}").andExpect(status().isOk())).get("token").asString();
    }

    private static String lookup(String ticket, String email, String code) {
        return "{\"ticket\":\"" + ticket + "\",\"email\":\"" + email + "\",\"code\":\"" + code + "\"}";
    }

    private String code(String email) throws Exception {
        var r = mvc.perform(post("/api/auth/email/start").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}")).andReturn();
        return json.readTree(r.getResponse().getContentAsString()).get("devCode").asString();
    }

    private ResultActions send(Login who, MockHttpServletRequestBuilder req, String body) throws Exception {
        if (who != null) req = req.header("Authorization", who.bearer());
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private long count(String sql) {
        return db.sql(sql).query(Long.class).single();
    }

    private Login login() throws Exception {
        return login(null);
    }

    private Login login(String fixed) {
        try {
            String email = fixed != null ? fixed : "pv-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
            String code = code(email);
            var verified = mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"acceptTerms\":true}"))
                    .andExpect(status().isOk())
                    .andReturn();
            return new Login(email, "Bearer " + json.readTree(verified.getResponse().getContentAsString()).get("token").asString());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
