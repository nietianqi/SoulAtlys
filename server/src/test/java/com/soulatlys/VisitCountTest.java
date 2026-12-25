package com.soulatlys;

import static com.soulatlys.ServicesFlowTest.err;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.ops.OpsController;
import com.soulatlys.visit.VisitCounts;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

/** 来访统计：只有每天的总数，格式不对的和爬虫不算，运营人员才能看 */
@SpringBootTest
@AutoConfigureMockMvc
class VisitCountTest {

    private static final String PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1";

    @Autowired MockMvc mvc;
    @Autowired OpsController ops;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired JdbcClient db;

    @BeforeEach
    void empty() {
        db.sql("delete from visit_count").update();
    }

    private Viewer user(String roles) {
        var u = new AppUser(UUID.randomUUID().toString().substring(0, 12) + "@test.example", "test", "zh-Hans", times.nowUtc());
        u.setRoles(roles);
        return new Viewer(users.save(u).getId(), null);
    }

    private void send(String step, String lang, String source, String page, String agent) throws Exception {
        mvc.perform(post("/api/visits").contentType(MediaType.APPLICATION_JSON).header("User-Agent", agent)
                        .content("{\"step\":\"%s\",\"lang\":\"%s\",\"source\":\"%s\",\"page\":\"%s\"}".formatted(step, lang, source, page)))
                .andExpect(status().isNoContent());
    }

    private int rows() {
        return db.sql("select count(*) from visit_count").query(Integer.class).single();
    }

    @Test
    void addsUpByDaySourceAndFirstPage() throws Exception {
        for (int i = 0; i < 3; i++) send("VISIT", "ja", "GOOGLE", "/tarot/daily", PHONE);
        send("USE", "ja", "GOOGLE", "/tarot/daily", PHONE);
        send("JOIN", "ja", "GOOGLE", "/tarot/daily", PHONE);
        send("VISIT", "ja", "GOOGLE", "/", PHONE);
        send("VISIT", "en", "DIRECT", "", PHONE);
        assertThat(rows()).isEqualTo(3);

        db.sql("insert into visit_count values (:day, 'ja', 'GOOGLE', '/old', 9, 9, 9)").param("day", times.today().minusDays(28)).update();
        var sums = ops.visits(user("MODERATOR"));
        assertThat(sums.days()).isEqualTo(28);
        assertThat(sums.sources()).containsExactly(new VisitCounts.BySource("ja", "GOOGLE", 4, 1, 1), new VisitCounts.BySource("en", "DIRECT", 1, 0, 0));
        assertThat(sums.pages()).containsExactly(new VisitCounts.ByPage("ja", "/tarot/daily", 3, 1, 1), new VisitCounts.ByPage("ja", "/", 1, 0, 0));
    }

    @Test
    void robotsAndMadeUpValuesAreNotCounted() throws Exception {
        send("VISIT", "ja", "GOOGLE", "/", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
        send("VISIT", "fr", "GOOGLE", "/", PHONE);
        send("VISIT", "ja", "GOOGLE", "/bookings?email=a@b.c", PHONE);
        send("VISIT", "ja", "GOOGLE", "https://example.com", PHONE);
        send("VISIT", "ja", "GOOGLE", "/" + "a".repeat(80), PHONE);
        mvc.perform(post("/api/visits").contentType(MediaType.APPLICATION_JSON).header("User-Agent", PHONE)
                .content("{\"step\":\"DROP\",\"lang\":\"ja\",\"source\":\"GOOGLE\",\"page\":\"/\"}")).andExpect(status().isBadRequest());
        assertThat(rows()).isZero();
    }

    @Test
    void onlyStaffCanSeeTheTotals() throws Exception {
        assertThat(err(() -> ops.visits(user("")))).isEqualTo("FORBIDDEN");
        mvc.perform(get("/api/ops/visits")).andExpect(status().isUnauthorized());
    }
}
