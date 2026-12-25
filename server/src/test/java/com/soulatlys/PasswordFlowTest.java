package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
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

/** 登录密码：先用验证码登录，再自愿设置。 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class PasswordFlowTest {

    private static final String GOOD = "correct horse 9";

    @Autowired MockMvc mvc;
    @Autowired TestClock clock;
    @Autowired JdbcClient db;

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
    void aNewAccountIsAskedOnceAndCanThenUseThePassword() throws Exception {
        String email = email();
        var first = byCode(email);
        assertThat(first.get("offerPassword").asBoolean()).isTrue();
        assertThat(first.get("created").asBoolean()).isTrue();
        String token = first.get("token").asString();
        send(token, get("/api/auth/password"), null).andExpect(jsonPath("$.set").value(false)).andExpect(jsonPath("$.verified").value(true));

        // 刚用验证码登录，不用再收一次
        set(token, GOOD, null).andExpect(status().isNoContent());
        send(token, get("/api/auth/password"), null).andExpect(jsonPath("$.set").value(true));
        assertThat(db.sql("select password_hash from app_user where email = :e").param("e", email).query(String.class).single())
                .startsWith("$2").doesNotContain(GOOD);

        var again = read(login(email.toUpperCase(), GOOD).andExpect(status().isOk()));
        assertThat(again.at("/user/email").asString()).isEqualTo(email);
        assertThat(again.get("offerPassword").asBoolean()).isFalse();
        assertThat(again.get("created").asBoolean()).isFalse();
        // 用密码登录不算验证过邮箱
        send(again.get("token").asString(), get("/api/auth/password"), null).andExpect(jsonPath("$.verified").value(false));
        // 验证码照样能登录，也不再问
        assertThat(byCode(email).get("offerPassword").asBoolean()).isFalse();
    }

    @Test
    void theErrorNeverTellsWhetherTheEmailIsRegistered() throws Exception {
        String withPassword = email();
        set(byCode(withPassword).get("token").asString(), GOOD, null).andExpect(status().isNoContent());
        String withoutPassword = email();
        byCode(withoutPassword);
        for (String who : new String[] {withPassword, withoutPassword, email()}) {
            for (int i = 0; i < 5; i++) {
                login(who, "wrong password").andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PASSWORD_WRONG"));
            }
            login(who, "wrong password").andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("PASSWORD_LOCKED"));
        }
    }

    @Test
    void afterFiveMistakesOnlyTheEmailCodeWorksForAWhile() throws Exception {
        String email = email();
        set(byCode(email).get("token").asString(), GOOD, null).andExpect(status().isNoContent());
        for (int i = 0; i < 4; i++) login(email, "wrong password");
        // 输对一次就重新计数
        login(email, GOOD).andExpect(status().isOk());
        for (int i = 0; i < 5; i++) login(email, "wrong password").andExpect(status().isBadRequest());
        login(email, GOOD).andExpect(status().isTooManyRequests());
        byCode(email);

        // 锁定期间一直有人试，也不会延长
        clock.advance(Duration.ofMinutes(14));
        login(email, "wrong password").andExpect(status().isTooManyRequests());
        clock.advance(Duration.ofMinutes(1));
        login(email, GOOD).andExpect(status().isOk());
    }

    @Test
    void settingItLaterNeedsAFreshEmailCode() throws Exception {
        String email = email();
        String token = byCode(email).get("token").asString();
        clock.advance(Duration.ofMinutes(10));
        send(token, get("/api/auth/password"), null).andExpect(jsonPath("$.verified").value(false));
        set(token, GOOD, null).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("REAUTH_REQUIRED"));

        String reauth = reauth(token);
        // 密码不合格时，验证结果还能接着用；成功后只能用一次
        set(token, "short", reauth).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PASSWORD_SHORT"));
        set(token, GOOD, reauth).andExpect(status().isNoContent());
        set(token, "another good one", reauth).andExpect(status().isForbidden());
        // 别人的验证结果不能用
        String other = byCode(email()).get("token").asString();
        set(token, "another good one", reauth(other)).andExpect(status().isForbidden());
        login(email, GOOD).andExpect(status().isOk());
    }

    @Test
    void changingItSignsOutOtherDevices() throws Exception {
        String email = email();
        String phone = byCode(email).get("token").asString();
        String laptop = byCode(email).get("token").asString();
        // 第一次设置不影响其他设备
        set(phone, GOOD, null).andExpect(status().isNoContent());
        send(laptop, get("/api/auth/me"), null).andExpect(status().isOk());

        set(phone, "a brand new one", null).andExpect(status().isNoContent());
        send(phone, get("/api/auth/me"), null).andExpect(status().isOk());
        send(laptop, get("/api/auth/me"), null).andExpect(status().isUnauthorized());
        login(email, GOOD).andExpect(status().isBadRequest());
        login(email, "a brand new one").andExpect(status().isOk());
    }

    @Test
    void onlyTheLengthIsChecked() throws Exception {
        String email = email();
        String token = byCode(email).get("token").asString();
        set(token, "1234567", null).andExpect(jsonPath("$.code").value("PASSWORD_SHORT"));
        // BCrypt 只认前 72 个字节，超过的不接受，不能悄悄截断
        set(token, "a".repeat(73), null).andExpect(jsonPath("$.code").value("PASSWORD_LONG"));
        set(token, "心".repeat(25), null).andExpect(jsonPath("$.code").value("PASSWORD_LONG"));
        set(token, "a".repeat(72), null).andExpect(status().isNoContent());
        login(email, "a".repeat(73)).andExpect(status().isBadRequest());
        login(email, "a".repeat(72)).andExpect(status().isOk());
        set(null, GOOD, null).andExpect(status().isUnauthorized());
    }

    @Test
    void closingTheAccountRemovesThePassword() throws Exception {
        String email = email();
        var me = byCode(email);
        String token = me.get("token").asString();
        set(token, GOOD, null).andExpect(status().isNoContent());
        send(token, post("/api/privacy/closure"), Map.of("reauth", reauth(token))).andExpect(status().isOk());
        assertThat(db.sql("select count(*) from app_user where id = :u and password_hash is null").param("u", me.at("/user/id").asLong())
                .query(Long.class).single()).isEqualTo(1);
        login(email, GOOD).andExpect(status().isBadRequest());
        byCode(email);
        login(email, GOOD).andExpect(status().isBadRequest());
    }

    private static String email() {
        return "pw-" + UUID.randomUUID().toString().substring(0, 12) + "@example.com";
    }

    private JsonNode byCode(String email) throws Exception {
        String code = read(send(null, post("/api/auth/email/start"), Map.of("email", email))).get("devCode").asString();
        return read(send(null, post("/api/auth/email/verify"), Map.of("email", email, "code", code, "acceptTerms", true)).andExpect(status().isOk()));
    }

    private String reauth(String token) throws Exception {
        String code = read(send(token, post("/api/privacy/reauth/start"), null)).get("devCode").asString();
        return read(send(token, post("/api/privacy/reauth"), Map.of("code", code)).andExpect(status().isOk())).get("token").asString();
    }

    private ResultActions login(String email, String password) throws Exception {
        return send(null, post("/api/auth/password/login"), Map.of("email", email, "password", password));
    }

    private ResultActions set(String token, String password, String reauth) throws Exception {
        return send(token, put("/api/auth/password"), reauth == null ? Map.of("password", password) : Map.of("password", password, "reauth", reauth));
    }

    private ResultActions send(String token, MockHttpServletRequestBuilder req, Object body) throws Exception {
        if (token != null) req = req.header("Authorization", "Bearer " + token);
        if (body != null) req = req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(req);
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
    }
}
