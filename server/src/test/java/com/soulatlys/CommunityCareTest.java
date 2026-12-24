package com.soulatlys;

import static com.soulatlys.ServicesFlowTest.err;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Times;
import com.soulatlys.community.CommunityAlertService;
import com.soulatlys.community.CommunityService;
import com.soulatlys.community.CommunityService.NewComment;
import com.soulatlys.community.CommunityService.NewPost;
import com.soulatlys.community.CommunityService.PostCard;
import com.soulatlys.community.CommunityService.Profile;
import com.soulatlys.community.CompanionService;
import com.soulatlys.community.CompanionService.Application;
import com.soulatlys.community.CompanionService.Decision;
import com.soulatlys.community.CompanionService.Prefs;
import com.soulatlys.community.ContentCheck;
import com.soulatlys.community.ModerationService;
import com.soulatlys.community.ModerationService.ReportAction;
import com.soulatlys.community.WaitingService;
import com.soulatlys.content.Lang;
import com.soulatlys.journal.MoodController;
import com.soulatlys.ops.OpsController;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import java.time.Duration;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

/** 社区 V5.2：有效回应和求助状态、危险举报、认证答疑、每日话题、后续更新、今日心情、暖心陪伴者和运营指标。只开放文字会谈，和正式环境一样。 */
@SpringBootTest(properties = "app.open-modes=TEXT")
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class CommunityCareTest {

    private static final Map<String, String> TRAINED = Map.of("LISTEN", "B", "ADVICE", "C", "DANGER", "A", "CONTACT", "C", "LIMIT", "B");

    @Autowired CommunityService community;
    @Autowired ModerationService moderation;
    @Autowired WaitingService waitingPosts;
    @Autowired CompanionService companions;
    @Autowired OpsController ops;
    @Autowired MoodController moods;
    @Autowired ProviderService providers;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired JdbcClient db;
    @Autowired MockMvc mvc;
    @Autowired TestClock clock;

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    // ---------- 有效回应和求助状态 ----------

    @Test
    void emojiAndOneOrTwoWordsDoNotCountAsAReply() {
        assertThat(List.of("🤗🤗🤗", "加油", "+1", "哈哈哈哈哈哈", "me too", "！！！？？", "抱抱❤️")).noneMatch(ContentCheck::meaningful);
        assertThat(List.of("我也经历过", "がんばって", "힘내세요 정말", "hang in there", "从桌面开始，十分钟就停")).allMatch(ContentCheck::meaningful);

        var author = member();
        var helper = member();
        long id = community.create(author, help("搬家以后一直睡不好"), Lang.ZH_HANS).id();
        var hug = community.comment(helper, id, new NewComment("🤗", null, false));
        // 照常发出，作者也收到站内提醒，但帖子还在等，写的人看到提示
        assertThat(hug.status()).isEqualTo("VISIBLE");
        assertThat(hug.brief()).isTrue();
        assertThat(waiting(helper)).contains(id);
        assertThat(waitingPosts.list(null)).extracting(WaitingService.Waiting::id).contains(id);
        assertThat(detail(author, id).care()).isEqualTo("WAITING");
        assertThat(detail(author, id).replies()).isEqualTo(1);
        assertThat(detail(helper, id).comments()).noneMatch(CommunityService.CommentView::brief);

        assertThat(community.comment(helper, id, new NewComment("换个枕头试试，我也是搬家后才发现的", null, false)).brief()).isFalse();
        assertThat(waiting(helper)).doesNotContain(id);
        assertThat(detail(author, id).care()).isEqualTo("ANSWERED");
    }

    @Test
    void blockingTheOnlyHelperBringsThePostBackAndUnblockingRestoresIt() {
        var author = member();
        var helper = member();
        long id = community.create(author, help("和室友因为垃圾分类吵架了"), Lang.ZH_HANS).id();
        community.comment(helper, id, new NewComment("我们家贴了一张分类表，之后就好多了", null, false));
        var at = answeredAt(id);
        assertThat(at).isNotNull();

        community.block(author, nickname(helper), true);
        assertThat(answeredAt(id)).isNull();
        assertThat(waiting(member())).contains(id);
        assertThat(detail(author, id).care()).isEqualTo("WAITING");
        community.block(author, nickname(helper), false);
        assertThat(answeredAt(id)).isNotNull();
        assertThat(waiting(member())).doesNotContain(id);

        // 回应的人拉黑作者也一样；有别人的有效回应时不受影响
        community.comment(member(), id, new NewComment("可以先约定一个倒垃圾的日子", null, false));
        community.block(helper, nickname(author), true);
        assertThat(waiting(member())).doesNotContain(id);
    }

    /** 第一条回应没有了，等了多久按仍有效的最早一条算，不留着原来的时间 */
    @Test
    void theFirstReplyTimeAlwaysFollowsTheEarliestReplyThatStillCounts() {
        clock.freeze();
        var staff = staff("MODERATOR");
        var author = member();
        var a = member();
        var b = member();
        long id = community.create(author, help("想问问大家怎么找房子"), Lang.ZH_HANS).id();
        clock.advance(Duration.ofHours(1));
        long first = community.comment(a, id, new NewComment("可以先看看公寓的初期费用", null, false)).id();
        clock.advance(Duration.ofHours(1));
        // 带联系方式的先审后发，26 小时后才放行；对方那时才看得到
        long held = community.comment(member(), id, new NewComment("加我微信 abcd1234 我发给你", null, false)).id();
        assertThat(waited(id)).isEqualTo(1);
        clock.advance(Duration.ofHours(24));
        moderation.decideComment(staff.userId(), held, true, null);
        clock.advance(Duration.ofHours(4));
        long second = community.comment(b, id, new NewComment("我是先住短租，再慢慢找的", null, false)).id();
        assertThat(waited(id)).isEqualTo(1);

        community.deleteComment(a, first);
        assertThat(waited(id)).isEqualTo(26);
        moderation.decideComment(staff.userId(), held, false, "ADS");
        assertThat(waited(id)).isEqualTo(30);

        // 拉黑和解除拉黑也重新算
        clock.advance(Duration.ofHours(10));
        community.comment(member(), id, new NewComment("看房那天记得试试水压", null, false));
        community.block(author, nickname(b), true);
        assertThat(waited(id)).isEqualTo(40);
        community.block(author, nickname(b), false);
        assertThat(waited(id)).isEqualTo(30);
        community.block(author, nickname(b), true);
        community.deleteComment(b, second);
        assertThat(waited(id)).isEqualTo(40);
    }

    private long waited(long id) {
        return db.sql("select published_at, answered_at from post where id = :p").param("p", id).query((rs, i) -> Duration.between(
                rs.getObject(1, java.time.LocalDateTime.class), rs.getObject(2, java.time.LocalDateTime.class)).toHours()).single();
    }

    @Test
    void onlyTheAuthorDecidesWhetherItHelped() {
        var author = member();
        var helper = member();
        clock.freeze();
        long id = community.create(author, help("想和爸妈说要留在日本"), Lang.ZH_HANS).id();
        long reply = community.comment(helper, id, new NewComment("我先写了一封信，见面时好开口一些", null, false)).id();
        community.helpful(author, reply, true);
        // 标记有帮助和“已得到帮助”是两件事
        assertThat(detail(helper, id).care()).isEqualTo("ANSWERED");
        assertThat(err(() -> community.care(helper, id, "HELPED"))).isEqualTo("POST_GONE");
        assertThat(err(() -> community.care(author, id, "DONE"))).isEqualTo("CARE_INVALID");

        // 仍想听听：回到“等你回应”，排在一条回应都没有的后面；七天后不再占位置
        community.care(author, id, "MORE");
        long alone = community.create(author, help("想和爸妈说不回去过年"), Lang.ZH_HANS).id();
        assertThat(waiting(helper)).filteredOn(List.of(id, alone)::contains).containsExactly(alone, id);
        assertThat(waitingPosts.list(null)).extracting(WaitingService.Waiting::id).doesNotContain(id);
        clock.advance(Duration.ofDays(8));
        assertThat(waiting(helper)).doesNotContain(id);
        assertThat(detail(helper, id).care()).isEqualTo("MORE");

        community.care(author, alone, "HELPED");
        assertThat(waiting(helper)).doesNotContain(alone);
        assertThat(detail(helper, alone).care()).isEqualTo("HELPED");

        // 暂停回应：别人不能写，作者和版主可以；恢复后照常
        community.care(author, id, "PAUSED");
        assertThat(detail(helper, id).canReply()).isFalse();
        assertThat(err(() -> community.comment(helper, id, new NewComment("后来怎么样了呢，还好吗", null, false)))).isEqualTo("REPLIES_PAUSED");
        community.comment(author, id, new NewComment("这几天先缓一缓", null, false));
        community.care(author, id, "OPEN");
        assertThat(detail(helper, id).canReply()).isTrue();

        // 经验分享和只收共鸣的树洞没有求助状态
        long quiet = community.create(author, hole("今天天气很好", "REACTIONS", "HAPPY"), Lang.ZH_HANS).id();
        assertThat(detail(helper, quiet).care()).isNull();
        assertThat(err(() -> community.care(author, quiet, "HELPED"))).isEqualTo("CARE_INVALID");
    }

    // ---------- 危险举报 ----------

    @Test
    void worryingAboutSomeoneReachesTheStaffOnDutyEvenAfterAnOrdinaryReport() {
        var staff = staff("SUPPORT");
        var mod = staff("MODERATOR");
        var author = member();
        var reader = member();
        long id = community.create(author, help("这几天谁也不想见，饭也不想吃"), Lang.ZH_HANS).id();
        long ordinary = community.create(author, help("想问问大家的看法是什么"), Lang.ZH_HANS).id();
        community.report(reader, "POST", ordinary, "SPAM", null);
        var first = community.report(reader, "POST", id, "OTHER", "先随便选的");
        assertThat(notes(staff, "OPS_COMMUNITY_ALERT")).isZero();

        // 同一个人改说担心安全：编号不变，案件升级，值班的人收到提醒
        var worried = community.report(reader, "POST", id, "DANGER", "TA 说已经几天没吃饭了");
        assertThat(worried.caseNo()).isEqualTo(first.caseNo());
        assertThat(notes(staff, "OPS_COMMUNITY_ALERT")).isEqualTo(1);
        // 别人也担心：合并成一条，不重复通知
        var second = member();
        community.report(second, "POST", id, "DANGER", null);
        community.report(reader, "POST", id, "DANGER", null);
        assertThat(notes(staff, "OPS_COMMUNITY_ALERT")).isEqualTo(1);
        var alert = alertOf(staff, id);
        assertThat(alert.reported()).isTrue();
        assertThat(alert.note()).isEqualTo("TA 说已经几天没吃饭了");

        // 审核队列里排在更早的普通举报前面
        var ours = ops.queue(mod, null).reports().stream().filter(r -> List.of(id, ordinary).contains(r.postId())).toList();
        assertThat(ours).extracting(ModerationService.QueueReport::reason).containsExactly("DANGER", "DANGER", "SPAM");

        // 版主可以认为成立但把内容留着，提醒仍等值班的人处理
        moderation.decideReport(mod.userId(), ours.get(1).id(), ReportAction.KEEP, null);
        assertThat(detail(reader, id).status()).isEqualTo("PUBLISHED");
        assertThat(alertOf(staff, id).reported()).isTrue();

        // 值班的人处理完，剩下的举报一起结案，举报的人收到结果
        ops.communityHandled(staff, alertOf(staff, id).id(), new OpsController.CommunityHandled(CommunityAlertService.Result.CONTACTED));
        assertThat(ops.queue(mod, null).reports()).noneMatch(r -> "DANGER".equals(r.reason()) && id == r.postId());
        assertThat(notes(reader, "REPORT_RESULT")).isEqualTo(1);
        assertThat(notes(second, "REPORT_RESULT")).isEqualTo(1);
        // 之后又有人担心，重新提醒
        community.report(second, "POST", id, "DANGER", null);
        assertThat(notes(staff, "OPS_COMMUNITY_ALERT")).isEqualTo(2);
    }

    @Test
    void certifiedRepliesWorkWithoutOpenBookingsAndNeverShowBookingNextToRisk() {
        var staff = staff("SUPPORT");
        var author = member();
        var counselor = member();
        long provider = providers.create(new NewProvider(counselor.userId(), Kind.COUNSELOR, "测试咨询师", List.of("zh-Hans"), List.of(Mode.VIDEO),
                List.of("LOVE"), Map.of("zh-Hans", "简介"), Map.of(), "臨床心理士", "認定協会", times.today().minusYears(2),
                times.today().plusYears(1), null, null, true));
        long id = community.create(author, help("不知道该不该继续这段关系"), Lang.ZH_HANS).id();
        // 视频还没开放，不能接预约，但资质有效、开了答疑权限，照样能用认证身份回应；这时不放预约入口
        assertThat(detail(counselor, id).canCertifiedReply()).isTrue();
        community.comment(counselor, id, new NewComment("可以先写下让你犹豫的三件事。", null, true));
        assertThat(detail(author, id).comments()).singleElement().satisfies(c -> {
            assertThat(c.role()).isEqualTo("COUNSELOR");
            assertThat(c.providerId()).isNull();
        });
        db.sql("update provider set certified_reply = false where id = :p").param("p", provider).update();
        assertThat(detail(counselor, id).canCertifiedReply()).isFalse();
        db.sql("update provider set certified_reply = true, expires_on = :d where id = :p").param("d", times.today().minusDays(1)).param("p", provider).update();
        assertThat(detail(counselor, id).canCertifiedReply()).isFalse();

        // 能接预约时有入口；有人担心作者的安全后整页都没有，确认没有危险才恢复
        db.sql("update provider set kind = 'LISTENER', modes = 'TEXT', training_on = :d, supervision_due = :s where id = :p")
                .param("d", times.today().minusYears(1)).param("s", times.today().plusDays(20)).param("p", provider).update();
        assertThat(detail(author, id).comments().getFirst().providerId()).isEqualTo(provider);
        community.report(counselor, "POST", id, "DANGER", null);
        assertThat(detail(author, id).comments().getFirst().providerId()).isNull();
        assertThat(detail(author, id).support()).isTrue();
        // 别人看不出这条帖子被担心过
        assertThat(detail(member(), id).support()).isFalse();
        ops.communityHandled(staff, alertOf(staff, id).id(), new OpsController.CommunityHandled(CommunityAlertService.Result.NO_DANGER));
        assertThat(detail(author, id).comments().getFirst().providerId()).isEqualTo(provider);
        assertThat(detail(author, id).support()).isFalse();
    }

    // ---------- 可见性、每日话题、后续更新 ----------

    @Test
    void lateNightHolesStayInTheHolesTabEvenForFollowers() {
        var author = member();
        var reader = member();
        community.follow(reader, nickname(author), true);
        atTokyo(23);
        long night = community.create(author, hole("睡不着，外面在下雨", "REPLIES", "LONELY"), Lang.ZH_HANS).id();
        atTokyo(14);
        long day = community.create(author, hole("午后有点困", "REPLIES", "TIRED"), Lang.ZH_HANS).id();
        clock.reset();
        for (String tab : List.of("following", "recommended", "waiting")) {
            assertThat(ids(reader, tab, null, null)).as(tab).contains(day).doesNotContain(night);
        }
        assertThat(ids(reader, "holes", null, null)).contains(night, day);
        // 按心情看树洞
        assertThat(ids(reader, "holes", "LONELY", null)).contains(night).doesNotContain(day);
    }

    @Test
    void topicAnswersAreAnonymousChatNotCallsForHelp() {
        var author = member();
        var reader = member();
        atTokyo(23);
        assertThat(community.meta().topics()).hasSize(7).doesNotHaveDuplicates()
                .first().isEqualTo(List.of("TIRED", "NEED", "FRIENDS", "ABROAD", "THANKS", "CHOICE", "NEXT_WEEK").get(times.today().getDayOfWeek().getValue() - 1));
        long id = community.create(author, answer("NEED", "被好好听完一句话"), Lang.ZH_HANS).id();
        var p = detail(reader, id);
        assertThat(p.topic()).isEqualTo("NEED");
        assertThat(p.board()).isEqualTo("LOVE");
        assertThat(p.mood()).isNull();
        assertThat(p.lateNight()).isFalse();
        assertThat(p.canReply()).isTrue();
        assertThat(p.care()).isNull();
        assertThat(ids(reader, null, null, "NEED")).contains(id);
        assertThat(ids(reader, null, null, "TIRED")).doesNotContain(id);
        assertThat(ids(reader, "recommended", null, null)).contains(id);
        // 不进树洞分栏，也不算等回应
        assertThat(ids(reader, "holes", null, null)).doesNotContain(id);
        assertThat(waiting(reader)).doesNotContain(id);
        assertThat(waitingPosts.list(null)).extracting(WaitingService.Waiting::id).doesNotContain(id);
        // 深夜命中危机词仍然先不公开
        assertThat(community.create(author, answer("NEED", "已经不想活了"), Lang.ZH_HANS).status()).isEqualTo("PENDING");
        assertThat(err(() -> community.create(author, answer("NOPE", "随便写一句"), Lang.ZH_HANS))).isEqualTo("TOPIC_INVALID");
    }

    @Test
    void followUpsReachThePeopleWhoHelpedOnceADay() {
        var author = member();
        var helper = member();
        var hugger = member();
        clock.freezeAtNoon();
        long id = community.create(author, help("明天要第一次用日语面试"), Lang.ZH_HANS).id();
        community.comment(helper, id, new NewComment("把自我介绍录下来听几遍，很有用", null, false));
        community.comment(hugger, id, new NewComment("加油", null, false));
        assertThat(err(() -> community.followUp(helper, id, "我来替 TA 写"))).isEqualTo("POST_GONE");

        var later = community.followUp(author, id, "面试过了，谢谢提醒我录音的人");
        assertThat(later.followUp()).isTrue();
        community.followUp(author, id, "下周开始上班");
        assertThat(notes(helper, "COMMUNITY_UPDATE")).isEqualTo(1);
        assertThat(notes(hugger, "COMMUNITY_UPDATE")).isZero();
        assertThat(detail(helper, id).comments()).filteredOn(CommunityService.CommentView::followUp).hasSize(2);
        assertThat(community.list(helper, "recommended", null, null, null, null, null, 0, Lang.ZH_HANS)).filteredOn(c -> c.id() == id)
                .singleElement().satisfies(c -> assertThat(c.followedUp()).isTrue());

        // 带联系方式的先待审，版主通过后才通知
        clock.advance(Duration.ofDays(1));
        var held = community.followUp(author, id, "想谢谢你，加我 LINE: abc123");
        assertThat(held.status()).isEqualTo("PENDING");
        assertThat(notes(helper, "COMMUNITY_UPDATE")).isEqualTo(1);
        moderation.decideComment(staff("MODERATOR").userId(), held.id(), true, null);
        assertThat(notes(helper, "COMMUNITY_UPDATE")).isEqualTo(2);

        // 到期的树洞不能写后续，也不会重新公开
        var day = hole("只想说给今天听", "REPLIES", "SAD");
        long gone = community.create(author, new NewPost(day.requestId(), day.board(), day.kind(), null, day.lang(), "", day.body(), List.of(), null,
                "SAD", "REPLIES", true, null, "DAY", false, null), Lang.ZH_HANS).id();
        clock.advance(Duration.ofHours(25));
        assertThat(err(() -> community.followUp(author, gone, "后来好多了"))).isEqualTo("POST_GONE");
        assertThat(err(() -> detail(helper, gone))).isEqualTo("POST_GONE");
    }

    // ---------- 今日心情 ----------

    @Test
    void todaysFeelingIsPrivateAndKeepsTheLevelAndTheNote() throws Exception {
        var me = member();
        var today = times.today().toString();
        assertThat(err(() -> moods.feeling(me, new MoodController.FeelingRequest("ECSTATIC", null)))).isEqualTo("MOOD_REQUIRED");
        // 只签到了心情，不替用户换算成五档状态
        var saved = moods.feeling(me, new MoodController.FeelingRequest("ANXIOUS", "明天要交房租"));
        assertThat(saved.day()).isEqualTo(new MoodController.MoodDay(today, null, "明天要交房租", "ANXIOUS"));
        assertThat(moods.week(me).recorded()).isEqualTo(1);
        // 五档状态和心情各记各的
        moods.set(me, today, new MoodController.SetRequest(1, "明天要交房租"));
        assertThat(moods.feeling(me, new MoodController.FeelingRequest("CALM", null)).day())
                .isEqualTo(new MoodController.MoodDay(today, 1, "明天要交房租", "CALM"));
        assertThat(moods.list(me, today, today)).hasSize(1);
        assertThat(moods.list(member(), today, today)).isEmpty();
        assertThat(moods.feeling(me, new MoodController.FeelingRequest("SAD", "真的不想活了")).crisis()).isTrue();
        // 签到不会发到社区，也不通知任何人
        assertThat(db.sql("select count(*) from post where author_id = :u").param("u", me.userId()).query(Long.class).single()).isZero();
        mvc.perform(get("/api/moods").param("from", today).param("to", today)).andExpect(status().isUnauthorized());
    }

    // ---------- 暖心陪伴者 ----------

    @Test
    void companionsAreTrainedReviewedAndClaimOnePostAtATime() {
        var staff = staff("SUPPORT");
        var a = member();
        var b = member();
        assertThat(err(() -> companions.apply(a.userId(), application(Map.of("LISTEN", "A"))))).isEqualTo("TRAINING_INCOMPLETE");
        companions.apply(a.userId(), application(TRAINED));
        assertThat(err(() -> companions.apply(a.userId(), application(TRAINED)))).isEqualTo("STATE_CHANGED");
        assertThat(err(() -> companions.desk(a.userId()))).isEqualTo("NOT_COMPANION");
        assertThat(err(() -> ops.companions(a))).isEqualTo("FORBIDDEN");
        // 退回后可以重新提交
        ops.companion(staff, a.userId(), new OpsController.Decision("RETURN", "INTRO"));
        assertThat(companions.me(a.userId()).reason()).isEqualTo("INTRO");
        companions.apply(a.userId(), application(TRAINED));
        ops.companion(staff, a.userId(), new OpsController.Decision("APPROVE", null));
        assertThat(notes(a, "COMPANION_ACTIVE")).isEqualTo(1);
        approved(b, staff);

        var author = member();
        atTokyo(12);
        long id = community.create(author, help("第一次一个人看病，有点害怕"), Lang.ZH_HANS).id();
        long risky = community.create(author, help("一个人看病，觉得不想活了"), Lang.ZH_HANS).id();
        long japanese = community.create(author, newPost("JAPAN_LIFE", "HELP", "LISTEN", "ja", "相談したいです", "ひとりで病院に行くのがこわいです", null, null, null), Lang.JA).id();
        // 有危机信号的由值班的人处理；不会的语言不列
        assertThat(open(a)).contains(id).doesNotContain(risky, japanese);
        assertThat(err(() -> companions.claim(a.userId(), risky))).isEqualTo("CLAIM_CLOSED");
        companions.claim(a.userId(), id);
        companions.claim(a.userId(), id);
        assertThat(companions.desk(a.userId()).mine()).extracting(CompanionService.Item::id).containsExactly(id);
        assertThat(open(b)).doesNotContain(id);
        assertThat(err(() -> companions.claim(b.userId(), id))).isEqualTo("CLAIM_TAKEN");
        // 只告诉作者有人正在写，不说是谁
        assertThat(detail(author, id).companion()).isTrue();
        assertThat(detail(b, id).companion()).isFalse();

        // 两小时没有回应就放回去；回应之后不再占着，带陪伴者标识
        clock.advance(Duration.ofHours(2));
        assertThat(open(b)).contains(id);
        companions.claim(b.userId(), id);
        assertThat(community.comment(b, id, new NewComment("可以先打电话问问要带什么，我第一次也很紧张", null, false)).role()).isEqualTo("COMPANION");
        assertThat(companions.desk(b.userId()).mine()).isEmpty();
        assertThat(open(a)).doesNotContain(id);
        assertThat(community.comment(author, id, new NewComment("谢谢你告诉我这些", null, false)).role()).isEqualTo("USER");

        for (int i = 0; i < 3; i++) companions.claim(a.userId(), community.create(author, help("想问问看病的事情 " + i), Lang.ZH_HANS).id());
        long fourth = community.create(author, help("还想问一件看病的事情"), Lang.ZH_HANS).id();
        assertThat(err(() -> companions.claim(a.userId(), fourth))).isEqualTo("CLAIM_LIMIT");

        // 停用后放回领取的帖子，不能删掉资料重新申请
        ops.companion(staff, a.userId(), new OpsController.Decision("STOP", "CONDUCT"));
        assertThat(db.sql("select count(*) from post_claim where user_id = :u").param("u", a.userId()).query(Long.class).single()).isZero();
        assertThat(err(() -> companions.leave(a.userId()))).isEqualTo("NOT_COMPANION");
        companions.leave(b.userId());
        assertThat(companions.me(b.userId())).isNull();
    }

    @Test
    void companionsWhoAreFreeHearAboutPostsNobodyAnswered() {
        var staff = staff("SUPPORT");
        var free = member();
        var busy = member();
        approved(free, staff);
        approved(busy, staff);
        companions.prefs(free.userId(), new Prefs(true, List.of("ko"), List.of("HABITS")));
        atTokyo(10);
        var author = member();
        community.create(author, newPost("JAPAN_LIFE", "HELP", "LISTEN", "ko", "이야기를 듣고 싶어요", "혼자 병원에 가는 게 무서워요", null, null, null), Lang.KO);
        companions.call();
        assertThat(notes(free, "COMPANION_CALL")).isZero();
        clock.advance(Duration.ofMinutes(61));
        companions.call();
        companions.call();
        assertThat(notes(free, "COMPANION_CALL")).isEqualTo(1);
        assertThat(notes(busy, "COMPANION_CALL")).isZero();
        // 还是那一条在等，不反复催；又有新等满一小时的才再说一次
        clock.advance(Duration.ofHours(6));
        companions.call();
        assertThat(notes(free, "COMPANION_CALL")).isEqualTo(1);
        community.create(author, newPost("JAPAN_LIFE", "HELP", "LISTEN", "ko", "하나 더 물어볼게요", "약은 어떻게 받아야 하나요", null, null, null), Lang.KO);
        clock.advance(Duration.ofMinutes(61));
        companions.call();
        assertThat(notes(free, "COMPANION_CALL")).isEqualTo(2);
    }

    // ---------- 运营指标 ----------

    @Test
    void statsCountPeopleWhoWereAnsweredNotHowMuchWasPosted() {
        var mod = staff("MODERATOR");
        assertThat(err(() -> ops.stats(member()))).isEqualTo("FORBIDDEN");
        var before = ops.stats(mod);
        var author = member();
        var helper = member();
        clock.freeze();
        clock.advance(Duration.ofDays(-10));
        long quick = community.create(author, help("想学做饭，从哪一道菜开始"), Lang.ZH_HANS).id();
        long late = community.create(author, help("想学剪头发，从哪里开始呢"), Lang.ZH_HANS).id();
        community.create(author, help("想学游泳，但是有点怕水"), Lang.ZH_HANS);
        clock.advance(Duration.ofHours(1));
        long reply = community.comment(helper, quick, new NewComment("番茄炒蛋，失败了也能吃", null, false)).id();
        community.helpful(author, reply, true);
        clock.advance(Duration.ofHours(30));
        community.comment(helper, late, new NewComment("先从修刘海开始，慢慢来", null, false));
        community.comment(author, late, new NewComment("好的谢谢你", null, false));
        community.report(helper, "POST", quick, "DANGER", null);
        clock.reset();

        var s = ops.stats(mod);
        assertThat(s.asked() - before.asked()).isEqualTo(3);
        assertThat(s.matured() - before.matured()).isEqualTo(3);
        assertThat(s.within24h() - before.within24h()).isEqualTo(1);
        assertThat(s.answered() - before.answered()).isEqualTo(2);
        assertThat(s.helped() - before.helped()).isEqualTo(1);
        assertThat(s.posters() - before.posters()).isEqualTo(1);
        assertThat(s.returned() - before.returned()).isEqualTo(1);
        assertThat(s.replies() - before.replies()).isEqualTo(2);
        assertThat(s.danger() - before.danger()).isEqualTo(1);
        assertThat(s.queued()).isEqualTo(s.danger());
        assertThat(s.waiting().get("zh-Hans") - before.waiting().getOrDefault("zh-Hans", 0)).isEqualTo(1);
        assertThat(s.medianMinutes()).isNotNull();
    }

    // ---------- 辅助 ----------

    private CommunityService.PostView detail(Viewer v, long id) {
        return community.detail(v, id, Lang.ZH_HANS);
    }

    private Object answeredAt(long id) {
        return db.sql("select answered_at from post where id = :p").param("p", id).query((rs, i) -> List.of(String.valueOf(rs.getObject(1)))).single()
                .getFirst().equals("null") ? null : id;
    }

    private String nickname(Viewer v) {
        return community.profile(v).nickname();
    }

    private long notes(Viewer v, String kind) {
        return db.sql("select count(*) from notification where user_id = :u and kind = :k").param("u", v.userId()).param("k", kind).query(Long.class).single();
    }

    private CommunityAlertService.Alert alertOf(Viewer staff, long postId) {
        return ops.communityAlerts(staff).stream().filter(a -> a.postId() == postId).findFirst().orElseThrow();
    }

    /** 领取之后才出现危机信号：马上收回，作者不再看到“有人正在回应”，由值班的人处理 */
    @Test
    void aDangerSignTakesThePostBackFromTheCompanion() {
        var staff = staff("SUPPORT");
        var companion = member();
        approved(companion, staff);
        var author = member();
        var reader = member();
        atTokyo(12);

        // 有人担心 TA 的安全
        long reported = community.create(author, help("最近一直睡不着，也不想出门"), Lang.ZH_HANS).id();
        companions.claim(companion.userId(), reported);
        assertThat(detail(author, reported).companion()).isTrue();
        community.report(reader, "POST", reported, "DANGER", null);
        assertThat(detail(author, reported).companion()).isFalse();
        assertThat(companions.desk(companion.userId()).mine()).isEmpty();
        assertThat(open(companion)).doesNotContain(reported);
        assertThat(err(() -> companions.claim(companion.userId(), reported))).isEqualTo("CLAIM_CLOSED");

        // 作者在自己的补充里写了危险的话
        long later = community.create(author, help("一个人过年有点难受"), Lang.ZH_HANS).id();
        companions.claim(companion.userId(), later);
        assertThat(community.comment(author, later, new NewComment("其实我不想活了", null, false)).crisis()).isTrue();
        assertThat(detail(author, later).companion()).isFalse();
        assertThat(err(() -> companions.claim(companion.userId(), later))).isEqualTo("CLAIM_CLOSED");

        // 普通举报不影响陪伴者
        long plain = community.create(author, help("不知道怎么开口请假"), Lang.ZH_HANS).id();
        companions.claim(companion.userId(), plain);
        community.report(reader, "POST", plain, "SPAM", null);
        assertThat(detail(author, plain).companion()).isTrue();
    }

    private List<Long> open(Viewer companion) {
        return companions.desk(companion.userId()).open().stream().map(CompanionService.Item::id).toList();
    }

    private void approved(Viewer v, Viewer staff) {
        companions.apply(v.userId(), application(TRAINED));
        companions.decide(staff.userId(), v.userId(), Decision.APPROVE, null);
    }

    private static Application application(Map<String, String> answers) {
        return new Application(answers, List.of("zh-Hans"), List.of("LIFE_CHANGE"), "我也一个人在日本，想陪陪刚来的人");
    }

    private List<Long> waiting(Viewer v) {
        return ids(v, "waiting", null, null);
    }

    /** 逐页取完 */
    private List<Long> ids(Viewer v, String tab, String mood, String topic) {
        var all = new ArrayList<Long>();
        for (int page = 0; ; page++) {
            var ids = community.list(v, tab, null, null, null, mood, topic, page, Lang.ZH_HANS).stream().map(PostCard::id).toList();
            all.addAll(ids);
            if (ids.size() < 20) return all;
        }
    }

    private static NewPost newPost(String board, String kind, String want, String lang, String title, String body, String mood, String mode, String topic) {
        return new NewPost(UUID.randomUUID().toString(), board, kind, want, lang, title, body, "HOLE".equals(kind) ? List.of() : List.of("LIFE_CHANGE"),
                null, mood, mode, false, null, null, false, topic);
    }

    private static NewPost help(String body) {
        return newPost("JAPAN_LIFE", "HELP", "LISTEN", "zh-Hans", "想听听大家的经验", body.length() < 10 ? body + "，想听听大家怎么说" : body, null, null, null);
    }

    private static NewPost hole(String body, String mode, String mood) {
        return newPost("JAPAN_LIFE", "HOLE", null, "zh-Hans", "", body, mood, mode, null);
    }

    private static NewPost answer(String topic, String body) {
        return newPost(null, "HOLE", null, "zh-Hans", "", body, null, null, topic);
    }

    private Viewer member() {
        var u = users.save(new AppUser("c" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "test", "zh-Hans", times.nowUtc()));
        var v = new Viewer(u.getId(), null);
        community.saveProfile(v, new Profile("用户" + u.getId(), "moon", true));
        return v;
    }

    private Viewer staff(String role) {
        var u = users.save(new AppUser("s" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "staff", "zh-Hans", times.nowUtc()));
        u.setRoles(role);
        users.save(u);
        return new Viewer(u.getId(), null);
    }

    /** 把冻结的时钟拨到东京时间最近一次（已经过去的）几点 */
    private void atTokyo(int hour) {
        clock.freeze();
        var tokyo = ZonedDateTime.now(clock).withZoneSameInstant(Times.TOKYO);
        var target = tokyo.withHour(hour).withMinute(0).withSecond(0).withNano(0);
        if (target.isAfter(tokyo)) target = target.minusDays(1);
        clock.advance(Duration.between(tokyo, target));
    }
}
