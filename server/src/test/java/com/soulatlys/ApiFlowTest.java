package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 走一遍 HTTP 接口：登录、每日一牌、写心事（含危机提示）。 */
@SpringBootTest
@AutoConfigureMockMvc
class ApiFlowTest {

    private static final String CLIENT = "test-client-0001";

    @Autowired MockMvc mvc;

    private final JsonMapper json = JsonMapper.builder().build();

    private JsonNode body(String content) {
        return json.readTree(content);
    }

    @Test
    void loginDrawAndWriteAnEntry() throws Exception {
        // 未登录不能写心事
        mvc.perform(post("/api/entries").header("X-Client-Id", CLIENT)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"feeling\":\"hi\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));

        var start = mvc.perform(post("/api/auth/email/start")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"Flow@Example.com\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String code = body(start.getResponse().getContentAsString()).get("devCode").asString();
        assertThat(code).matches("\\d{6}");

        // 首次登录必须同意条款，验证码不会因此作废
        mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"flow@example.com\",\"code\":\"" + code + "\",\"acceptTerms\":false}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TERMS_REQUIRED"));

        var verified = mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"flow@example.com\",\"code\":\"" + code + "\",\"acceptTerms\":true,\"locale\":\"ja\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("flow@example.com"))
                .andReturn();
        String token = body(verified.getResponse().getContentAsString()).get("token").asString();
        String bearer = "Bearer " + token;

        mvc.perform(get("/api/auth/me").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.displayName").value("flow"))
                .andExpect(jsonPath("$.user.locale").value("ja"));

        // 自己切换语言后账号跟着改；不支持的语言、没有登录的都不改
        mvc.perform(put("/api/me/locale").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"locale\":\"ko\"}"))
                .andExpect(status().isNoContent());
        for (String bad : new String[] {"{\"locale\":\"fr\"}", "{}"}) {
            mvc.perform(put("/api/me/locale").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content(bad))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("LOCALE_INVALID"));
        }
        mvc.perform(put("/api/me/locale").contentType(MediaType.APPLICATION_JSON).content("{\"locale\":\"en\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", bearer))
                .andExpect(jsonPath("$.user.locale").value("ko"));

        mvc.perform(get("/api/tarot/daily").header("Authorization", bearer))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_DRAWN"));
        mvc.perform(post("/api/tarot/daily").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"SELF\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("SELF"))
                .andExpect(jsonPath("$.card.roman").exists());

        mvc.perform(post("/api/entries").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"feeling\":\"今天有点累，但还好\",\"sourceKind\":\"TAROT\",\"sourceLabel\":\"每日一牌\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.crisis").value(false))
                .andExpect(jsonPath("$.entry.feeling").value("今天有点累，但还好"))
                .andExpect(jsonPath("$.entry.pending").value(false));
        mvc.perform(post("/api/entries").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"feeling\":\"有时候觉得活不下去\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.crisis").value(true));

        // 第二批的两种占卜也能写进心事
        for (String kind : new String[] {"MATCH", "LOT"}) {
            mvc.perform(post("/api/entries").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fact\":\"记一下\",\"sourceKind\":\"" + kind + "\",\"sourceLabel\":\"" + kind + "\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.entry.sourceKind").value(kind));
        }

        mvc.perform(get("/api/entries").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));

        mvc.perform(post("/api/auth/logout").header("Authorization", bearer)).andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/me").header("Authorization", bearer)).andExpect(status().isUnauthorized());
    }

    private String login(String email) throws Exception {
        var start = mvc.perform(post("/api/auth/email/start")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}"))
                .andReturn();
        String code = body(start.getResponse().getContentAsString()).get("devCode").asString();
        var verified = mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"acceptTerms\":true}"))
                .andExpect(status().isOk())
                .andReturn();
        return "Bearer " + body(verified.getResponse().getContentAsString()).get("token").asString();
    }

    @Test
    void zodiacAndNumerologyProfiles() throws Exception {
        mvc.perform(get("/api/zodiac"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(12))
                .andExpect(jsonPath("$[9].code").value("CAPRICORN"))
                .andExpect(jsonPath("$[9].from").value("12-22"));
        mvc.perform(get("/api/zodiac/LEO"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sign.name").value("狮子座"))
                .andExpect(jsonPath("$.profile.tip").isNotEmpty())
                .andExpect(jsonPath("$.facts.element").value("火象"))
                .andExpect(jsonPath("$.facts.mode").value("固定"))
                .andExpect(jsonPath("$.facts.ruler").value("太阳"))
                .andExpect(jsonPath("$.detail.keywords.length()").value(3))
                .andExpect(jsonPath("$.detail.recharge").isNotEmpty())
                .andExpect(jsonPath("$.recommendation.slug").isNotEmpty());
        mvc.perform(get("/api/zodiac/NOPE")).andExpect(status().isNotFound());

        mvc.perform(get("/api/numerology/11"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.number").value(11))
                .andExpect(jsonPath("$.profile.stress").isNotEmpty())
                .andExpect(jsonPath("$.detail.love").isNotEmpty());
        mvc.perform(get("/api/numerology/10"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NUMBER_NOT_FOUND"));
    }

    @Test
    void birthdayIsStoredOnlyWhenAskedAndCanBeDeleted() throws Exception {
        mvc.perform(get("/api/me/birthday").header("X-Client-Id", CLIENT)).andExpect(status().isUnauthorized());

        String bearer = login("birthday@example.com");
        mvc.perform(get("/api/me/birthday").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.birthday").isEmpty());
        mvc.perform(put("/api/me/birthday").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"birthday\":\"2999-01-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BIRTHDAY_INVALID"));
        mvc.perform(put("/api/me/birthday").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"birthday\":\"1992-08-14\"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/me/birthday").header("Authorization", bearer))
                .andExpect(jsonPath("$.birthday").value("1992-08-14"));
        mvc.perform(delete("/api/me/birthday").header("Authorization", bearer)).andExpect(status().isNoContent());
        mvc.perform(get("/api/me/birthday").header("Authorization", bearer))
                .andExpect(jsonPath("$.birthday").isEmpty());
    }

    @Test
    void contentFollowsAcceptLanguage() throws Exception {
        mvc.perform(get("/api/zodiac/LEO").header("Accept-Language", "ja"))
                .andExpect(status().isOk())
                .andExpect(header().string("Vary", org.hamcrest.Matchers.containsString("Accept-Language")))
                .andExpect(jsonPath("$.sign.name").value("獅子座"))
                .andExpect(jsonPath("$.sign.nameEn").value("Leo"));
        mvc.perform(get("/api/numerology/11").header("Accept-Language", "en-US,en;q=0.9"))
                .andExpect(jsonPath("$.title").value("The Intuitive"));
        mvc.perform(get("/api/zodiac/LEO").header("Accept-Language", "ko"))
                .andExpect(jsonPath("$.sign.name").value("사자자리"));
        mvc.perform(post("/api/tarot/daily").header("X-Client-Id", "lang-client-0001").header("Accept-Language", "ko")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"SELF\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.question").value(org.hamcrest.Matchers.startsWith("오늘의")))
                .andExpect(jsonPath("$.reading").isNotEmpty())
                .andExpect(jsonPath("$.card.keywords.length()").value(3))
                .andExpect(jsonPath("$.card.watch").isNotEmpty())
                .andExpect(jsonPath("$.card.act").isNotEmpty());
    }

    @Test
    void lenormandAndSafetyTerms() throws Exception {
        mvc.perform(get("/api/lenormand/daily").header("X-Client-Id", "lenormand-client-01"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_DRAWN"));
        mvc.perform(post("/api/lenormand/daily").header("X-Client-Id", "lenormand-client-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topicCard.number").exists())
                .andExpect(jsonPath("$.hintCard.number").exists())
                .andExpect(jsonPath("$.topicCard.symbol").isNotEmpty())
                .andExpect(jsonPath("$.hintCard.keywords.length()").value(3))
                .andExpect(jsonPath("$.hintCard.love").isNotEmpty())
                .andExpect(jsonPath("$.question").isNotEmpty());
        mvc.perform(get("/api/safety/terms"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.terms.length()").value(org.hamcrest.Matchers.greaterThan(10)));
    }

    @Test
    void signMatchUsesTheElementPairInEitherOrderAndNeedsNoBirthday() throws Exception {
        mvc.perform(get("/api/match").param("me", "ARIES").param("other", "CANCER").param("relation", "LOVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.me.element").value("FIRE"))
                .andExpect(jsonPath("$.other.element").value("WATER"))
                .andExpect(jsonPath("$.me.communication").isNotEmpty())
                .andExpect(jsonPath("$.pair.title").value(org.hamcrest.Matchers.startsWith("火与水")))
                .andExpect(jsonPath("$.pair.spark").isNotEmpty())
                .andExpect(jsonPath("$.pair.opener").isNotEmpty())
                .andExpect(jsonPath("$.me.modeName").value("开创"))
                .andExpect(jsonPath("$.mode.body").isNotEmpty())
                .andExpect(jsonPath("$.recommendation.slug").value("intimacy"));
        // 顺序反过来是同一组文案
        mvc.perform(get("/api/match").param("me", "PISCES").param("other", "SAGITTARIUS").header("Accept-Language", "ja"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pair.title").value(org.hamcrest.Matchers.startsWith("火と水")))
                .andExpect(jsonPath("$.me.elementName").value("水のサイン"));
        mvc.perform(get("/api/match").param("me", "ARIES").param("other", "ARIES").param("relation", "BOSS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RELATION_INVALID"));
        mvc.perform(get("/api/match").param("me", "ARIES").param("other", "DRAGON"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SIGN_NOT_FOUND"));
    }

    @Test
    void dailyLotIsDrawnOncePerDay() throws Exception {
        mvc.perform(get("/api/lots/daily").header("X-Client-Id", "lot-client-01"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_DRAWN"));
        String first = mvc.perform(post("/api/lots/daily").header("X-Client-Id", "lot-client-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lot.number").exists())
                .andExpect(jsonPath("$.lot.verse").isNotEmpty())
                .andExpect(jsonPath("$.lot.step").isNotEmpty())
                .andExpect(jsonPath("$.lot.reading").isNotEmpty())
                .andExpect(jsonPath("$.lot.love").isNotEmpty())
                .andExpect(jsonPath("$.lot.outing").isNotEmpty())
                .andExpect(jsonPath("$.lot.lost").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String again = mvc.perform(get("/api/lots/daily").header("X-Client-Id", "lot-client-01"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat(again).isEqualTo(first);
    }

    @Test
    void wrongCodeIsRejected() throws Exception {
        mvc.perform(post("/api/auth/email/start")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"wrong@example.com\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"wrong@example.com\",\"code\":\"000000\",\"acceptTerms\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CODE_INVALID"));
    }

    @Test
    void quizListIsPublic() throws Exception {
        mvc.perform(get("/api/quizzes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(17))
                .andExpect(jsonPath("$[0].questionCount").value(16))
                .andExpect(jsonPath("$[7].slug").value("big-five"))
                .andExpect(jsonPath("$[7].kind").value("SCALE"));
        mvc.perform(get("/api/quizzes/big-five").header("Accept-Language", "ja"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions.length()").value(50))
                .andExpect(jsonPath("$.questions[0].options.length()").value(5))
                .andExpect(jsonPath("$.dimensions.length()").value(5))
                .andExpect(jsonPath("$.source").isNotEmpty())
                // 计分方向不下发，避免影响作答
                .andExpect(jsonPath("$.questions[0].reverse").doesNotExist())
                .andExpect(jsonPath("$.questions[0].behavior").doesNotExist());
        mvc.perform(get("/api/quizzes/nope")).andExpect(status().isNotFound());
        mvc.perform(get("/api/quizzes").header("Accept-Language", "en"))
                .andExpect(jsonPath("$[0].title").value("Me in Close Relationships"))
                .andExpect(jsonPath("$[0].direction").value("Love & partners"));
        mvc.perform(get("/api/quizzes/boundaries").header("Accept-Language", "ja"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("わたしの境界線"))
                .andExpect(jsonPath("$.questions[0].options.length()").value(3));
        mvc.perform(get("/api/quiz-recommendation").param("theme", "PEOPLE").header("Accept-Language", "ko"))
                .andExpect(jsonPath("$.recommendation.title").value("나의 경계선"));
    }
}
