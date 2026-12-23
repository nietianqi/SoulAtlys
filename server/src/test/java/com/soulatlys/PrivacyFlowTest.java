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
    void diceBecomesPrivateOnlyWhenTheUserSavesANote() throws Exception {
        var me = login();
        send(me, post("/api/entries"), """
                {"sourceKind":"ASTRO_DICE","sourceLabel":"占星骰子 · 水星 / 金牛座 / 10","nextStep":"先确认时间"}
                """).andExpect(status().isOk());
        mvc.perform(get("/api/entries").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].sourceKind").value("ASTRO_DICE"));
        mvc.perform(get("/api/entries").header("Authorization", login().bearer()))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Autowired com.soulatlys.content.ContentService cards;
    @Autowired com.soulatlys.usage.DailyUsageService dailyUsage;

    @Test
    void fullDeckAndPeriodBoundaries() throws Exception {
        for (var lang : com.soulatlys.content.Lang.values()) {
            assertThat(cards.deck(lang)).hasSize(78);
            assertThat(cards.tarot(lang)).hasSize(22);
            assertThat(cards.deck(lang).getLast().code()).isEqualTo("pentacles-king");
        }
        var day = java.time.LocalDate.of(2028, 2, 29);
        clock.advance(Duration.between(times.nowUtc(), Times.tokyoStartUtc(day)));
        mvc.perform(get("/api/zodiac/ARIES/outlook?period=week"))
                .andExpect(jsonPath("$.start").value("2028-02-28")).andExpect(jsonPath("$.end").value("2028-03-05"));
        mvc.perform(get("/api/zodiac/ARIES/outlook?period=month"))
                .andExpect(jsonPath("$.end").value("2028-02-29"));
        // 同一周里十二星座的主题各不相同
        var themes = new java.util.HashSet<String>();
        for (var sign : cards.zodiac(com.soulatlys.content.Lang.ZH_HANS)) {
            var o = read(mvc.perform(get("/api/zodiac/" + sign.code() + "/outlook?period=week")).andExpect(status().isOk()));
            assertThat(o.at("/overview").asString()).isNotBlank();
            themes.add(o.at("/theme").asString());
        }
        assertThat(themes).hasSize(12);
        mvc.perform(get("/api/zodiac/ARIES/outlook?period=day")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/zodiac/INVALID/outlook?period=week")).andExpect(status().isNotFound());
    }

    @Test
    void spreadRequiresStageAndActiveAccessAndNeverRedraws() throws Exception {
        var me = login();
        long id = read(mvc.perform(get("/api/auth/me").header("Authorization", me.bearer()))).at("/user/id").asLong();
        var v = new Viewer(id, null);
        var stage4 = new com.soulatlys.config.AppConfig.AppProperties(false,true,30,4,false,false);
        var member = new com.soulatlys.growth.Membership(db,times,new com.soulatlys.growth.Gateway(json),json,stage4,growthTx);
        var draws = new com.soulatlys.tarot.DiscoveryController(cards, times, stage4, dailyUsage, member,
                com.soulatlys.unlock.Kit.unlocks(db,times,stage4,member,growthQuizzes));
        // 手工创建的控制器没有事务代理，抽牌要自己包一层
        class Draws {
            com.soulatlys.tarot.DiscoveryController.Spread draw(Viewer who, com.soulatlys.content.Lang lang) {
                return growthTx.execute(tx -> draws.draw(who, lang));
            }
            com.soulatlys.tarot.DiscoveryController.Spread view(Viewer who, com.soulatlys.content.Lang lang) { return draws.view(who, lang); }
        }
        var m4 = new Draws();
        var zh = com.soulatlys.content.Lang.ZH_HANS;
        mvc.perform(get("/api/tarot/spread")).andExpect(jsonPath("$.sample").value(true));
        send(me, post("/api/tarot/spread"), "{}").andExpect(status().isNotFound());
        assertThat(ServicesFlowTest.err(() -> m4.draw(v,zh))).isEqualTo("UNLOCK_REQUIRED");
        db.sql("insert into spread_access (user_id,starts_at,ends_at) values(:u,:s,:e)")
                .param("u",id).param("s",times.nowUtc().minusDays(1)).param("e",times.nowUtc().plusDays(1)).update();
        var one = m4.draw(v,zh);
        assertThat(one.sample()).isFalse();
        assertThat(one.cards()).extracting(c -> c.code()).hasSize(3).doesNotHaveDuplicates();
        var first = cards.tarot(zh).get(one.cards().getFirst().number());
        assertThat(one.notes()).hasSize(3).doesNotContainNull().first().isEqualTo(first.watch());
        assertThat(m4.draw(v, com.soulatlys.content.Lang.JA).cards().stream().map(c -> c.code()).toList())
                .isEqualTo(one.cards().stream().map(c -> c.code()).toList());
        assertThat(m4.view(v,zh)).isEqualTo(one);
        // 会员当天到期，已经抽到的不收回
        db.sql("update spread_access set ends_at=:t where user_id=:u").param("t",times.nowUtc()).param("u",id).update();
        assertThat(m4.view(v,zh)).isEqualTo(one);
        assertThat(dailyUsage.get(v.subjectKey(), "DAILY_TAROT",times.today()).used()).isZero();
        clock.advance(Duration.ofDays(1));
        assertThat(m4.view(v,zh).sample()).isTrue();
        assertThat(ServicesFlowTest.err(() -> m4.draw(v,zh))).isEqualTo("UNLOCK_REQUIRED");
    }

    @Test
    void readerPilotIsPrivateVersionedAndSeparateFromCounseling() throws Exception {
        var me = login();
        var staff = login();
        db.sql("update app_user set roles='SUPPORT' where email=:e").param("e",staff.email()).update();
        var form = "{\"specialty\":\"TAROT\",\"lang\":\"ja\",\"accepted\":true}";
        send(me, post("/api/readers/me"), "{}").andExpect(status().isBadRequest());
        var first = read(send(me, post("/api/readers/me"), form).andExpect(status().isOk()));
        long id = first.get("id").asLong();
        String path = "/api/readers/" + id + "/review";
        send(me,post("/api/readers/me"),form).andExpect(jsonPath("$.id").value(id));
        send(me,get("/api/readers/queue"),"").andExpect(status().isForbidden());
        send(staff,get("/api/readers/queue"),"").andExpect(jsonPath("$[0].userId").doesNotExist());
        send(staff,post(path),"{\"revision\":1,\"approve\":false}").andExpect(status().isOk());
        send(me,post("/api/readers/me"),form).andExpect(jsonPath("$.revision").value(3));
        send(staff,post(path),"{\"revision\":1,\"approve\":true}").andExpect(status().isConflict());
        send(staff,post(path),"{\"revision\":3,\"approve\":true}").andExpect(status().isOk());
        send(me,get("/api/readers/me"),"").andExpect(jsonPath("$[0].status").value("SHORTLISTED"));
        send(me,delete("/api/readers/me"),"").andExpect(status().isOk());
        send(me,get("/api/readers/me"),"").andExpect(jsonPath("$.length()").value(0));
    }

    @Autowired org.springframework.transaction.support.TransactionTemplate growthTx;
    @Autowired com.soulatlys.quiz.QuizService growthQuizzes;
    @Autowired com.soulatlys.unlock.UnlockOrders growthOrders;
    @Autowired com.soulatlys.tarot.TarotService growthTarot;
    @Autowired com.soulatlys.safety.SafetyService growthSafety;

    @Test
    void paidCycleRenewalCancellationAndCloudCredits() throws Exception {
        var login=login();
        long u=read(mvc.perform(get("/api/auth/me").header("Authorization",login.bearer()))).at("/user/id").asLong();
        var v=new Viewer(u,null);
        var lang=com.soulatlys.content.Lang.ZH_HANS;
        class Provider extends com.soulatlys.growth.Gateway {
            long start=times.nowUtc().toEpochSecond(java.time.ZoneOffset.UTC);
            boolean canceled,stop,fail;
            String invoice="paid";
            int calls;
            Provider(){super(PrivacyFlowTest.this.json);}
            @Override public JsonNode stripe(String key,String path,Map<String,String> fields,String idempotency) {
                if(path.startsWith("prices/")) return json.valueToTree(Map.of("currency","jpy","unit_amount",980,"recurring",Map.of("interval","month","interval_count",1)));
                if(path.equals("customers")) return json.valueToTree(Map.of("id","cus_"+u));
                if(path.equals("checkout/sessions")) return json.valueToTree(Map.of("id","cs_"+u,"url","https://checkout.stripe.com/test"));
                if(path.startsWith("checkout/sessions/")) return json.valueToTree(Map.of("customer","cus_"+u,"subscription","sub_example","status","complete"));
                if(!path.startsWith("subscriptions/")) throw new AssertionError(path);
                return json.valueToTree(Map.of("customer","cus_"+u,"status",canceled?"canceled":"active","cancel_at_period_end",stop,
                    "latest_invoice",Map.of("status",invoice),"items",Map.of("data",List.of(Map.of("price",Map.of("id","price_test"),
                    "current_period_start",start,"current_period_end",start+2592000)))));
            }
            @Override public JsonNode respond(String key,Map<String,Object> body) {
                calls++;
                assertThat(body.get("store")).isEqualTo(false);
                if(fail) throw com.soulatlys.common.ApiException.conflict("FAILED","test");
                return json.valueToTree(Map.of("status","completed","usage",Map.of("total_tokens",45),
                  "output",List.of(Map.of("content",List.of(Map.of("type","output_text","text","先写下一个小目标。"))))));
            }
        }
        var provider=new Provider();
        var stage4=new com.soulatlys.config.AppConfig.AppProperties(false,true,30,4,false,false);
        var service=new com.soulatlys.growth.Membership(db,times,provider,json,stage4,growthTx);
        Map.of("key","test","secret","test","price","price_test","origin","https://example.test","aiKey","test").forEach((k,val)->
            org.springframework.test.util.ReflectionTestUtils.setField(service,k,val));
        var unlocks=com.soulatlys.unlock.Kit.unlocks(db,times,stage4,service,growthQuizzes);
        var reading=new com.soulatlys.growth.Reading(service,provider,growthTarot,growthSafety,growthTx,times,db,unlocks);
        org.springframework.test.util.ReflectionTestUtils.setField(reading,"model","test");
        growthTx.executeWithoutResult(tx->service.action(v,lang,"checkout"));
        assertThat(service.status(v).pending()).isTrue();
        assertThat(service.status(v).active()).isFalse();
        String body=json.writeValueAsString(Map.of("data",Map.of("object",Map.of("customer","cus_"+u))));
        var mac=javax.crypto.Mac.getInstance("HmacSHA256");
        mac.init(new javax.crypto.spec.SecretKeySpec("test".getBytes(),"HmacSHA256"));
        String sig="t="+provider.start+",v1="+java.util.HexFormat.of().formatHex(mac.doFinal((provider.start+"."+body).getBytes()));
        assertThat(ServicesFlowTest.err(()->service.event(sig,body+" "))).isEqualTo("SIGNATURE");
        growthTx.executeWithoutResult(tx->service.event(sig,body));
        growthTx.executeWithoutResult(tx->service.event(sig,body));
        assertThat(service.status(v).remaining()).isEqualTo(60);
        var code=growthTarot.draw(v,null,lang).card().code();
        var question=new com.soulatlys.growth.Reading.Ask(UUID.randomUUID(),true,code,List.of(),"我想了解工作");
        provider.fail=true;
        assertThat(ServicesFlowTest.err(()->reading.ask(v,lang,question))).isEqualTo("FAILED");
        assertThat(service.status(v).remaining()).isEqualTo(60);
        provider.fail=false;
        assertThat(reading.ask(v,lang,question).remaining()).isEqualTo(59);
        assertThat(ServicesFlowTest.err(()->reading.ask(v,lang,question))).isEqualTo("DUPLICATE");
        for(int i=0;i<59;i++) db.sql("insert into reading_meter(user_id,request_id,period_start,created_at,tokens) select user_id,:id,starts_at,starts_at,12 from spread_access where user_id=:u")
            .param("u",u).param("id",UUID.randomUUID().toString()).update();
        var next=new com.soulatlys.growth.Reading.Ask(UUID.randomUUID(),true,code,List.of(),"继续");
        assertThat(ServicesFlowTest.err(()->reading.ask(v,lang,next))).isEqualTo("LIMIT");
        assertThat(provider.calls).isEqualTo(2);
        // 会员次数用完后，也可以看广告多问一次；失败不扣，成功才扣
        var item=com.soulatlys.unlock.Item.READING;
        assertThat(unlocks.offer(v,item,null).membership()).isFalse();
        var ad=growthTx.execute(tx->unlocks.start(v,item,null));
        clock.advance(Duration.ofSeconds(15));
        assertThat(growthTx.execute(tx->unlocks.finish(v,ad.id(),false)).left()).isEqualTo(1);
        provider.fail=true;
        assertThat(ServicesFlowTest.err(()->reading.ask(v,lang,next))).isEqualTo("FAILED");
        assertThat(unlocks.credits(u,item)).isEqualTo(1);
        provider.fail=false;
        assertThat(reading.ask(v,lang,next).remaining()).isZero();
        assertThat(unlocks.credits(u,item)).isZero();
        assertThat(ServicesFlowTest.err(()->reading.ask(v,lang,new com.soulatlys.growth.Reading.Ask(UUID.randomUUID(),true,code,List.of(),"再问")))).isEqualTo("LIMIT");
        // 续费时新账单先是草稿，订阅仍为 active：权益延续到新周期，不在扣款前中断
        clock.advance(Duration.ofDays(30));provider.start+=2592000;provider.stop=true;provider.invoice="draft";
        growthTx.executeWithoutResult(tx->service.action(v,lang,"refresh"));
        assertThat(service.status(v).active()).isTrue();
        assertThat(service.status(v).remaining()).isEqualTo(60);
        assertThat(service.status(v).cancelEnd()).isTrue();
        provider.canceled=true;
        growthTx.executeWithoutResult(tx->service.action(v,lang,"refresh"));
        assertThat(service.status(v).active()).isFalse();
        var today=growthTarot.draw(v,null,lang).card().code();
        assertThat(ServicesFlowTest.err(()->reading.ask(v,lang,new com.soulatlys.growth.Reading.Ask(UUID.randomUUID(),true,today,List.of(),"你好")))).isEqualTo("UNLOCK_REQUIRED");
    }

    @Autowired com.soulatlys.privacy.PrivacyService growthPrivacy;
    @Autowired com.soulatlys.auth.AppUserRepository growthUsers;

    @Test
    void closingExpiresAnUnpaidCheckoutBeforeClosing() throws Exception {
        var me=login();
        long u=read(mvc.perform(get("/api/auth/me").header("Authorization",me.bearer()))).at("/user/id").asLong();
        var v=new Viewer(u,null);
        var expired=new java.util.concurrent.atomic.AtomicBoolean();
        var provider=new com.soulatlys.growth.Gateway(json) {
            @Override public JsonNode stripe(String key,String path,Map<String,String> fields,String idempotency) {
                if(path.startsWith("prices/")) return json.valueToTree(Map.of("currency","jpy","unit_amount",980,"recurring",Map.of("interval","month","interval_count",1)));
                if(path.equals("customers")) return json.valueToTree(Map.of("id","cus_"+u));
                if(path.equals("checkout/sessions")) return json.valueToTree(Map.of("id","cs_"+u,"url","https://checkout.stripe.com/test"));
                if(path.equals("checkout/sessions/cs_"+u+"/expire")) {expired.set(true);return json.valueToTree(Map.of("status","expired"));}
                if(path.equals("checkout/sessions/cs_"+u)) return json.valueToTree(Map.of("customer","cus_"+u,"status",expired.get()?"expired":"open"));
                throw new AssertionError(path);
            }
        };
        var service=new com.soulatlys.growth.Membership(db,times,provider,json,
            new com.soulatlys.config.AppConfig.AppProperties(false,true,30,4,false,false),growthTx);
        Map.of("key","test","secret","test","price","price_test","origin","https://example.test","aiKey","test").forEach((k,val)->
            org.springframework.test.util.ReflectionTestUtils.setField(service,k,val));
        service.action(v,com.soulatlys.content.Lang.ZH_HANS,"checkout");
        assertThat(service.status(v).pending()).isTrue();
        var privacy=new com.soulatlys.privacy.PrivacyController(growthPrivacy,growthUsers,service,growthOrders);
        // 未通过再验证时不动外部结账页
        assertThat(ServicesFlowTest.err(()->privacy.close(v,new com.soulatlys.privacy.PrivacyController.CloseRequest("wrong")))).isEqualTo("REAUTH_REQUIRED");
        assertThat(expired.get()).isFalse();
        // 放弃付款的结账页先被结束，注销不再被挡住
        var closed=privacy.close(v,new com.soulatlys.privacy.PrivacyController.CloseRequest(reauth(me)));
        assertThat(expired.get()).isTrue();
        assertThat(closed.ticket()).isNotBlank();
        assertThat(count("select count(*) from growth_customer where user_id = "+u)).isZero();
    }

    @Test
    void sevenDaysExcludePrivateTextOtherUsersAndRemovedReflections() throws Exception {
        var me = login();
        var other = login();
        var day = times.today();
        mvc.perform(get("/api/moods/week")).andExpect(status().isUnauthorized());
        send(me,put("/api/moods/"+day),"{\"mood\":0,\"note\":\"private\"}").andExpect(status().isOk());
        var body = """
            {"clientKey":"practice-one","sourceKind":"REFLECTION","topic":"EMOTION","fact":"private","nextStep":"walk"}
            """;
        var entry = read(send(me,post("/api/entries"),body)).at("/entry/id").asLong();
        send(me,post("/api/entries"),body).andExpect(status().isOk());
        var mine = get("/api/moods/week").header("Authorization",me.bearer());
        var week = read(mvc.perform(mine));
        assertThat(week.path("days").size()).isEqualTo(7);
        assertThat(week.at("/days/6/mood").asInt(-1)).isZero();
        assertThat(week.at("/days/0/mood").isNull() || week.at("/days/0/mood").isMissingNode()).isTrue();
        assertThat(week.path("reflections").asInt()).isOne();
        assertThat(week.toString()).doesNotContain("private","walk","note");
        mvc.perform(get("/api/moods/week").header("Authorization",other.bearer()))
            .andExpect(jsonPath("$.reflections").value(0)).andExpect(jsonPath("$.recorded").value(0));
        clock.advance(Duration.ofDays(6));
        mvc.perform(mine).andExpect(jsonPath("$.days[0].reflections").value(1));
        mvc.perform(delete("/api/entries/"+entry).header("Authorization",me.bearer())).andExpect(status().is2xxSuccessful());
        mvc.perform(mine).andExpect(jsonPath("$.reflections").value(0));
        clock.advance(Duration.ofDays(1));
        mvc.perform(mine).andExpect(jsonPath("$.recorded").value(0));
    }

    private String saveToday(Login me) throws Exception {
        var draw = read(send(me, post("/api/tarot/daily"), "{}").andExpect(status().isOk()));
        String body = "{\"code\":\"" + draw.at("/card/code").asString() + "\"}";
        send(me, put("/api/tarot/calendar/" + times.today()), body).andExpect(status().isOk());
        return body;
    }

    @Test
    void studyNeverCreatesADrawAndOnlyTodaysCardCanBeSaved() throws Exception {
        var me = login();
        for (String lang : List.of("zh-Hans", "ja", "en", "ko")) {
            mvc.perform(get("/api/tarot/guide").header("Accept-Language", lang))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(78))
                    .andExpect(jsonPath("$[0].card.code").value("fool"))
                    .andExpect(jsonPath("$[0].themes.SELF").isNotEmpty())
                    .andExpect(jsonPath("$[77].card.scene").isNotEmpty())
                    .andExpect(jsonPath("$[77].card.watch").isEmpty())
                    .andExpect(jsonPath("$[77].themes").isEmpty());
        }
        mvc.perform(get("/api/tarot/calendar")).andExpect(status().isUnauthorized());
        String url = "/api/tarot/calendar/" + times.today();
        send(me, put(url), "{\"code\":\"fool\"}").andExpect(status().isNotFound());
        String body = saveToday(me);
        send(me, put(url), body).andExpect(status().isOk());
        send(me, put(url), "{\"code\":\"fake\"}").andExpect(status().isConflict());
        var other = login();
        send(other, delete(url), "").andExpect(status().isOk());
        mvc.perform(get("/api/tarot/calendar").header("Authorization", other.bearer()))
                .andExpect(jsonPath("$.days.length()").value(0));
        var month = java.time.YearMonth.from(times.today());
        mvc.perform(get("/api/tarot/calendar?month=" + month).header("Authorization", me.bearer()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.days.length()").value(1));
        mvc.perform(get("/api/tarot/calendar?month=" + month.plusMonths(1)).header("Authorization", me.bearer()))
                .andExpect(status().isBadRequest());
        send(me, delete(url), "").andExpect(status().isOk());
        assertThat(saveToday(me)).isEqualTo(body);
        clock.advance(Duration.ofDays(1));
        saveToday(me);
        send(me, put(url), body).andExpect(status().isConflict());
        mvc.perform(delete("/api/privacy/data/RECORDS").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.deleted").value(2));
        mvc.perform(get("/api/tarot/daily").header("Authorization", me.bearer())).andExpect(status().isOk());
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

        saveToday(me);
        send(me, post("/api/work/application"), """
                {"kind":"COUNSELOR","name":"测试","languages":["ja"],"modes":["VIDEO"],"directions":["LOVE"],"introLang":"ja",
                 "intro":"紹介文","limits":"対応範囲","qualification":"公認心理師","issuer":"発行元","revision":0}""").andExpect(status().isOk());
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
        assertThat(data.at("/account/providerApplication/intro").asString()).isEqualTo("紹介文");
        assertThat(data.at("/account/providerApplication").has("reviewedBy")).isFalse();
        assertThat(data.at("/records/0/feeling").asString()).isEqualTo("有点委屈");
        assertThat(data.at("/records/0/nextStep").asString()).isEqualTo("周一先问清楚");
        assertThat(data.at("/recordActions/0/kind").asString()).isEqualTo("STEP");
        assertThat(data.at("/moods/0/note").asString()).isEqualTo("吃了好吃的");
        assertThat(data.at("/tarotCalendar").size()).isEqualTo(1);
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
        saveToday(me);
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
        assertThat(count("select count(*) from tarot_saved where user_id = " + userId)).isZero();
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
        db.sql("insert into booking_followup (booking_id, user_id, ask_on, outcome) select id, user_id, date '2027-01-10', 'HARDER' from booking where code = :c").param("c", booking).update();

        mvc.perform(get("/api/privacy/closure").header("Authorization", me.bearer()))
                .andExpect(jsonPath("$.openItems[0].type").value("BOOKING"))
                .andExpect(jsonPath("$.openItems[0].code").value(booking))
                .andExpect(jsonPath("$.retained[0]").value("BOOKINGS"));
        String ticket = read(send(me, post("/api/privacy/closure"), "{\"reauth\":\"" + reauth(me) + "\"}")
                        .andExpect(jsonPath("$.status").value("PROCESSING")))
                .get("ticket").asString();
        // 预约和付款记录隔离保留，会谈分享立即撤回
        assertThat(count("select count(*) from booking where user_id = " + userId)).isEqualTo(1);
        assertThat(count("select count(*) from booking_followup where user_id = " + userId)).isZero();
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
