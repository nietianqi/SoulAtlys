package com.soulatlys.auth;

import static java.util.Map.entry;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * 没登录就能读的接口只有下面这些，其余的一律要求登录。搜索引擎的爬虫就是没登录的访客，
 * 新加的接口忘了检查登录时，这里会失败：要么补上检查，要么写进 OPEN 并说明为什么可以公开。
 */
@SpringBootTest(properties = "app.stage=4") // 全部开放，和线上一样
@AutoConfigureMockMvc
class LoginRequiredTest {

    private static final Map<String, String> OPEN = Map.ofEntries(
            // 公开内容，和谁在看无关
            entry("/api/tarot/guide", "图鉴"),
            entry("/api/tarot/spreads", "牌阵介绍"),
            entry("/api/tarot/spreads/{code}", "牌阵介绍"),
            entry("/api/zodiac", "星座"),
            entry("/api/zodiac/{code}", "星座"),
            entry("/api/zodiac/{sign}/outlook", "星座运势"),
            entry("/api/match", "星座配对"),
            entry("/api/numerology/{number}", "数字含义"),
            entry("/api/quizzes", "测评列表"),
            entry("/api/quizzes/{slug}", "测评题目"),
            entry("/api/quizzes/{slug}/outcomes", "每种结果的一般说明，和谁做过无关"),
            entry("/api/quizzes/{slug}/report-sample", "报告样例"),
            entry("/api/pairs/open", "双人测评是否开放"),
            entry("/api/pairs/questions", "双人测评题目"),
            entry("/api/safety/terms", "危机词，浏览器里也要判断"),
            entry("/api/auth/social", "可用的登录方式"),
            entry("/api/auth/social/{name}/callback", "第三方登录跳回来，此时还没登录"),
            entry("/api/community/meta", "板块和标签"),
            entry("/api/community/posts", "社区公开帖子"),
            entry("/api/community/posts/{id}", "社区公开帖子"),
            entry("/api/talk/open", "倾诉咨询是否开放"),
            entry("/api/talk/providers", "公开的服务者资料"),
            entry("/api/talk/providers/{id}", "公开的服务者资料"),
            entry("/api/talk/matches", "公开的服务者资料"),
            // 游客自己的内容，按设备编号区分，别人的设备拿不到
            entry("/api/answer-book/today", "这台设备今天的次数"),
            entry("/api/lenormand/daily", "这台设备今天的牌"),
            entry("/api/lots/daily", "这台设备今天的签"),
            entry("/api/tarot/daily", "这台设备今天的牌"),
            entry("/api/readings/back", "这台设备昨天的牌"),
            entry("/api/quiz-recommendation", "按这台设备做过的测评推荐"),
            entry("/api/quiz-attempts/{id}", "这台设备做的测评，编号对不上设备时是找不到"),
            entry("/api/quizzes/{slug}/report", "这台设备做的测评，没解锁时没有内容"),
            entry("/api/unlocks", "价格和这台设备的解锁状态"),
            // 没登录时只返回空的
            entry("/api/notifications/unread", "没登录时是 0"),
            entry("/api/talk/bookings/upcoming", "没登录时是空的"),
            entry("/api/talk/followups/due", "没登录时是空的"),
            entry("/api/talk/rooms/{code}", "编号不存在时先回答找不到；编号对了也要登录，而且只有双方能看"),
            // 知道编号才能打开，而且只有一部分内容
            entry("/api/pairs/invite/{code}", "收到邀请的人还没登录，只看得到关系和对方的称呼"));

    /** 必填的参数随便给一个合法的，免得还没检查登录就因为缺参数返回 400 */
    private static final Map<String, String> PARAMS = Map.of("from", "2026-12-01", "to", "2026-12-02", "kind", "LISTENER", "lang", "ja",
            "item", "SPREAD", "a", "ARIES", "b", "LEO", "period", "WEEK", "status", "OPEN", "month", "2026-12");

    @Autowired MockMvc mvc;
    @Autowired @Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping mappings;

    @Test
    void everythingElseNeedsLogin() throws Exception {
        var answered = new TreeMap<String, String>();
        var all = new TreeSet<String>();
        for (var info : mappings.getHandlerMethods().keySet()) {
            if (!info.getMethodsCondition().getMethods().contains(RequestMethod.GET)) continue;
            for (String path : info.getPatternValues()) {
                all.add(path);
                var request = get(path.replaceAll("\\{[^}]+}", "1")).header("X-Client-Id", "search-robot-1");
                PARAMS.forEach(request::param);
                var res = mvc.perform(request).andReturn().getResponse();
                if (res.getStatus() != 401) answered.put(path, String.valueOf(res.getStatus()));
            }
        }
        assertThat(all).as("清单里写了已经不存在的接口").containsAll(OPEN.keySet());
        answered.keySet().removeAll(OPEN.keySet());
        assertThat(answered).as("没登录就有回应、又没写进 OPEN 的接口").isEmpty();
        assertThat(all.size()).as("真的查到了接口").isGreaterThan(80);
    }
}
