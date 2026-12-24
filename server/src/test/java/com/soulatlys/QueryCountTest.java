package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.community.CommunityService;
import com.soulatlys.community.CommunityService.NewComment;
import com.soulatlys.community.CommunityService.NewPost;
import com.soulatlys.community.CommunityService.PostCard;
import com.soulatlys.community.CommunityService.Profile;
import com.soulatlys.community.ModerationService;
import com.soulatlys.content.Lang;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import com.soulatlys.tarot.SpreadService;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.datasource.DelegatingDataSource;

/** 打开一个页面要查几次数据库，不能随着内容变多而变多。以前热帖有一条回应就多查一次，300 条回应要查 313 次 */
@SpringBootTest(properties = {"app.stage=4", "spring.datasource.url=jdbc:h2:mem:querycount;MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=VALUE;DB_CLOSE_DELAY=-1"})
@Import(QueryCountTest.Counting.class)
class QueryCountTest {

    private static final AtomicInteger QUERIES = new AtomicInteger();

    @TestConfiguration
    static class Counting {
        @Bean
        static BeanPostProcessor countingDataSource() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String name) {
                    return bean instanceof DataSource ds ? counted(ds) : bean;
                }
            };
        }

        private static DataSource counted(DataSource ds) {
            return new DelegatingDataSource(ds) {
                @Override
                public Connection getConnection() throws SQLException {
                    var real = super.getConnection();
                    return (Connection) Proxy.newProxyInstance(QueryCountTest.class.getClassLoader(), new Class<?>[] {Connection.class}, (p, method, args) -> {
                        if (method.getName().equals("prepareStatement")) QUERIES.incrementAndGet();
                        try {
                            return method.invoke(real, args);
                        } catch (InvocationTargetException e) {
                            throw e.getCause();
                        }
                    });
                }
            };
        }
    }

    @Autowired CommunityService community;
    @Autowired ModerationService moderation;
    @Autowired SpreadService spreads;
    @Autowired ProviderService providers;
    @Autowired AppUserRepository users;
    @Autowired Times times;

    @Test
    void aPostWithManyRepliesTakesAsManyQueriesAsOneWithTwo() {
        var author = member();
        var reader = member();
        long id = help(author);
        reply(id, 2);
        int few = count(() -> community.detail(reader, id, Lang.ZH_HANS));
        reply(id, 8);
        assertThat(community.detail(reader, id, Lang.ZH_HANS).comments()).hasSize(10);
        assertThat(count(() -> community.detail(reader, id, Lang.ZH_HANS))).isEqualTo(few);
    }

    @Test
    void bookmarksAndListsTakeOneQueryNoMatterHowMany() {
        var reader = member();
        var ids = java.util.stream.IntStream.range(0, 5).mapToObj(i -> help(member())).toList();
        ids.forEach(id -> community.bookmark(reader, id, true));
        assertThat(community.bookmarks(reader)).extracting(PostCard::id).containsExactlyInAnyOrderElementsOf(ids);
        assertThat(count(() -> community.bookmarks(reader))).isEqualTo(1);
        assertThat(count(() -> community.list(reader, "recommended", null, null, null, null, null, 0, Lang.ZH_HANS))).isEqualTo(1);
        // 等你回应不够一页时多查一次更早的
        assertThat(count(() -> community.list(reader, "waiting", null, null, null, null, null, 0, Lang.ZH_HANS))).isLessThanOrEqualTo(2);
    }

    @Test
    void theModerationQueueReadsAllReportsAtOnce() {
        long id = help(member());
        reply(id, 1);
        long comment = community.detail(member(), id, Lang.ZH_HANS).comments().getFirst().id();
        community.report(member(), "POST", id, "SPAM", null);
        int one = count(() -> moderation.queue(null));
        community.report(member(), "COMMENT", comment, "SPAM", "看着像广告");
        community.report(member(), "POST", id, "DANGER", null);
        var reports = moderation.queue(null).reports();
        assertThat(count(() -> moderation.queue(null))).isEqualTo(one);
        // 有危险的排最前，评论的举报带着它所在的帖子
        assertThat(reports).extracting(r -> r.targetType() + " " + r.targetId() + " " + r.postId() + " " + r.reason() + " " + r.excerpt())
                .containsExactly("POST " + id + " " + id + " DANGER 想听听大家的想法", "POST " + id + " " + id + " SPAM 想听听大家的想法",
                        "COMMENT " + comment + " " + id + " SPAM 我也有过这样的时候，后来慢慢好了");
    }

    @Test
    void twelveSpreadsAreCheckedTogether() {
        var viewer = member();
        assertThat(count(() -> spreads.list(viewer, Lang.ZH_HANS))).isEqualTo(2);
    }

    @Test
    void moreProvidersDoNotMeanMoreQueries() {
        provider();
        int one = count(() -> providers.search("LISTENER", "zh-Hans", null, null, null));
        provider();
        provider();
        assertThat(providers.search("LISTENER", "zh-Hans", null, null, null)).hasSize(3);
        assertThat(count(() -> providers.search("LISTENER", "zh-Hans", null, null, null))).isEqualTo(one);
    }

    private static int count(Runnable read) {
        QUERIES.set(0);
        read.run();
        return QUERIES.get();
    }

    private long help(Viewer author) {
        return community.create(author, new NewPost(UUID.randomUUID().toString(), "LOVE", "HELP", "ADVICE", "zh-Hans", "想听听大家的想法",
                "这几天总是睡不好，想找人说说话", List.of("ATTACHMENT"), null, null, null, false, null, null, false, null), Lang.ZH_HANS).id();
    }

    private void reply(long id, int people) {
        for (int i = 0; i < people; i++) community.comment(member(), id, new NewComment("我也有过这样的时候，后来慢慢好了", null, false));
    }

    private Viewer member() {
        var u = users.save(new AppUser("q" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "test", "zh-Hans", times.nowUtc()));
        var v = new Viewer(u.getId(), null);
        community.saveProfile(v, new Profile("数数" + u.getId(), "moon", true));
        return v;
    }

    private void provider() {
        var today = times.today();
        long id = providers.create(new NewProvider(member().userId(), Kind.LISTENER, "测试倾听师", List.of("zh-Hans"), List.of(Mode.TEXT),
                List.of("LOVE"), Map.of("zh-Hans", "简介"), Map.of(), null, null, null, null, today.minusMonths(1), today.plusMonths(1), false));
        var start = times.nowUtc().plusDays(1).truncatedTo(ChronoUnit.HOURS);
        providers.publish(id, List.of(start, start.plusHours(2)));
    }
}
