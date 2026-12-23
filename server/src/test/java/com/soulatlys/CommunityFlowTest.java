package com.soulatlys;

import static com.soulatlys.ServicesFlowTest.err;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Features;
import com.soulatlys.common.Times;
import com.soulatlys.community.CommunityService;
import com.soulatlys.community.CommunityService.NewCard;
import com.soulatlys.community.CommunityService.NewComment;
import com.soulatlys.community.CommunityService.NewPost;
import com.soulatlys.community.CommunityService.Profile;
import com.soulatlys.community.CommunityService.Settings;
import com.soulatlys.community.ContentCheck;
import com.soulatlys.community.ModerationService;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import com.soulatlys.tarot.TarotService;
import java.time.Duration;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** 社区发帖、审核、回复和结果卡，对照 PRD F07 的验收用例。 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClock.Config.class)
class CommunityFlowTest {

    @Autowired CommunityService community;
    @Autowired ModerationService moderation;
    @Autowired QuizService quizzes;
    @Autowired TarotService tarot;
    @Autowired ProviderService providers;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired JdbcClient db;
    @Autowired MockMvc mvc;
    @Autowired TestClock clock;

    private final JsonMapper json = JsonMapper.builder().build();

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    @Test
    void contentCheckFlagsContactsLinksAndPaidReadings() {
        assertThat(ContentCheck.check("可以加我 LINE: abc123")).contains(ContentCheck.Flag.CONTACT);
        assertThat(ContentCheck.check("mail me at someone@example.com")).contains(ContentCheck.Flag.CONTACT);
        assertThat(ContentCheck.check("看这里 https://example.com")).contains(ContentCheck.Flag.LINK);
        assertThat(ContentCheck.check("有料鑑定します、PayPayで")).contains(ContentCheck.Flag.FORTUNE_SERVICE, ContentCheck.Flag.PAYMENT);
        assertThat(ContentCheck.check("我是心理咨询师，可以帮你")).contains(ContentCheck.Flag.IMPERSONATION);
        assertThat(ContentCheck.check("deadline: 明天要交报告，online 会议也很多")).isEmpty();
        assertThat(ContentCheck.check("异地恋第二年，越来越不知道该说什么")).isEmpty();
    }

    @Test
    void contactDetailsSendAPostToReviewAndTheModeratorPublishesIt() {
        var author = member();
        var reader = member();
        var created = community.create(author, help("可以加我 LINE: abc123 慢慢聊"), Lang.ZH_HANS);
        assertThat(created.status()).isEqualTo("PENDING");
        assertThat(created.reviewReason()).isEqualTo("CONTACT");
        assertThat(err(() -> community.detail(reader, created.id(), Lang.ZH_HANS))).isEqualTo("POST_GONE");
        assertThat(community.detail(author, created.id(), Lang.ZH_HANS).status()).isEqualTo("PENDING");

        moderation.decidePost(moderator().userId(), created.id(), ModerationService.PostAction.APPROVE, null);
        assertThat(community.detail(reader, created.id(), Lang.ZH_HANS).status()).isEqualTo("PUBLISHED");
    }

    @Test
    void publishingTwiceWithTheSameRequestCreatesOnePost() {
        var author = member();
        var req = help("这几天总是睡不好，想找人说说话");
        var first = community.create(author, req, Lang.ZH_HANS);
        var second = community.create(author, req, Lang.ZH_HANS);
        assertThat(second.id()).isEqualTo(first.id());
        assertThat(db.sql("select count(*) from post where request_id = :r").param("r", req.requestId()).query(Long.class).single()).isEqualTo(1);
    }

    @Test
    void waitingListIgnoresTheAuthorsOwnRepliesAndRemovedReplies() {
        var author = member();
        var helper = member();
        long id = community.create(author, help("刚来日本三个月，周末一个人有点难熬"), Lang.ZH_HANS).id();
        assertThat(waiting(helper)).contains(id);
        // 自己的求助帖不出现在自己的“等你回应”里
        assertThat(waiting(author)).doesNotContain(id);

        // T07-3：作者自己补充不算有效回复
        community.comment(author, id, new NewComment("补充一下，我在大阪", null, false));
        assertThat(waiting(helper)).contains(id);

        var reply = community.comment(helper, id, new NewComment("我刚来时也这样，后来去了社区的日语角", null, false));
        assertThat(reply.status()).isEqualTo("VISIBLE");
        assertThat(waiting(helper)).doesNotContain(id);
        // 作者收到回复提醒，提醒里没有回复正文
        var note = db.sql("select params from notification where user_id = :u and kind = 'COMMUNITY_REPLY'")
                .param("u", author.userId()).query(String.class).list();
        assertThat(note).hasSize(1).allSatisfy(p -> assertThat(p).doesNotContain("日语角"));

        // T07-5：唯一的有效回复被下架后，帖子回到“等你回应”
        moderation.decideComment(moderator().userId(), reply.id(), false, "SPAM");
        assertThat(waiting(helper)).contains(id);

        // 回复的原评论被删除后，引用去掉，回复保留
        var first = community.comment(helper, id, new NewComment("周末可以去附近的公园走走", null, false));
        var answer = community.comment(author, id, new NewComment("谢谢，我试试", first.id(), false));
        assertThat(answer.replyTo().id()).isEqualTo(first.id());
        community.deleteComment(helper, first.id());
        var kept = community.detail(author, id, Lang.ZH_HANS).comments().stream().filter(c -> c.id() == answer.id()).findFirst().orElseThrow();
        assertThat(kept.replyTo()).isNull();
        assertThat(kept.replyToRemoved()).isTrue();
    }

    @Test
    void deletedPostsAreGoneEverywhere() {
        var author = member();
        var reader = member();
        long id = community.create(author, help("想问问大家怎么和室友沟通分摊费用"), Lang.ZH_HANS).id();
        community.delete(author, id);
        // T07-2
        assertThat(err(() -> community.detail(reader, id, Lang.ZH_HANS))).isEqualTo("POST_GONE");
        assertThat(err(() -> community.detail(author, id, Lang.ZH_HANS))).isEqualTo("POST_GONE");
        assertThat(err(() -> community.comment(reader, id, new NewComment("还在吗", null, false)))).isEqualTo("POST_GONE");
        assertThat(community.list(reader, "recommended", null, null, null, 0)).extracting(CommunityService.PostCard::id).doesNotContain(id);
    }

    @Test
    void certifiedCounselorRepliesCannotCarryContactsAndOthersCannotClaimTheBadge() {
        var author = member();
        var counselor = member();
        providers.create(new NewProvider(counselor.userId(), Kind.COUNSELOR, "测试咨询师", List.of("zh-Hans"), List.of(Mode.VIDEO),
                List.of("LOVE"), Map.of("zh-Hans", "简介"), Map.of(), "臨床心理士", "認定協会", times.today().minusYears(2),
                times.today().plusYears(1), null, null, true));
        long id = community.create(author, help("分手半年了还是常常想起他，正常吗"), Lang.ZH_HANS).id();

        // T07-7：认证回应里的联系方式在提交时就被拦截
        assertThat(err(() -> community.comment(counselor, id, new NewComment("可以加我 LINE: counselor01 详细聊", null, true))))
                .isEqualTo("CONTACT_NOT_ALLOWED");
        var ok = community.comment(counselor, id, new NewComment("想起对方是很常见的，可以留意它是否影响到睡眠和工作。", null, true));
        assertThat(ok.role()).isEqualTo("COUNSELOR");
        assertThat(ok.providerId()).isNotNull();
        assertThat(err(() -> community.comment(member(), id, new NewComment("我也是专业的", null, true)))).isEqualTo("CERTIFIED_NOT_ALLOWED");
    }

    @Test
    void sharedQuizCardHasCountsButNoAnswersAndFollowsTheReadersLanguage() throws Exception {
        var author = member();
        var detail = quizzes.detail("intimacy", author, Lang.ZH_HANS);
        var result = quizzes.submit("intimacy", author, java.util.Collections.nCopies(detail.questions().size(), 1), detail.version(), Lang.ZH_HANS);
        var req = newPost(UUID.randomUUID().toString(), "LOVE", "SHARE", null, "zh-Hans", "测完亲密关系的小测试",
                "原来我遇到分歧时最常做的是先了解再决定。", List.of("PARTNERSHIP"), new NewCard("QUIZ", null, result.attemptId()));
        long id = community.create(author, req, Lang.ZH_HANS).id();

        // T07-6：结果卡只有各做法的次数，没有答题记录
        String stored = db.sql("select card from post where id = :id").param("id", id).query(String.class).single();
        assertThat(stored).doesNotContain("answers").contains("intimacy");
        var zh = community.detail(member(), id, Lang.ZH_HANS);
        var ja = community.detail(member(), id, Lang.JA);
        assertThat(zh.card().quiz().counts()).isNotEmpty();
        assertThat(ja.card().quiz().title()).isNotEqualTo(zh.card().quiz().title());
        assertThat(json.writeValueAsString(zh)).doesNotContain("answers");

        // 别人的测评结果不能拿来发帖
        var other = member();
        var stolen = newPost(UUID.randomUUID().toString(), "LOVE", "SHARE", null, "zh-Hans", "借用一下结果卡",
                "看看别人测出来是什么样子的结果。", List.of("PARTNERSHIP"), new NewCard("QUIZ", null, result.attemptId()));
        assertThat(err(() -> community.create(other, stolen, Lang.ZH_HANS))).isNotNull();
        assertThat(err(() -> community.previewCard(other, stolen.card(), Lang.ZH_HANS))).isEqualTo("ATTEMPT_NOT_FOUND");
        assertThat(err(() -> community.previewCard(author, new NewCard("TAROT", "NOPE", null), Lang.ZH_HANS))).isEqualTo("CARD_INVALID");
        mvc.perform(get("/api/community/card").param("kind", "QUIZ").param("attemptId", String.valueOf(result.attemptId())))
                .andExpect(status().isUnauthorized());

        // 维度测评的卡片连同当时的平均分一起存，以后加题也不变
        var scale = quizzes.detail("attachment", author, Lang.ZH_HANS);
        var scaled = quizzes.submit("attachment", author, java.util.Collections.nCopies(scale.questions().size(), 2), scale.version(), Lang.ZH_HANS);
        long second = community.create(author, newPost(UUID.randomUUID().toString(), "LOVE", "SHARE", null, "zh-Hans", "测了关系里的远和近",
                "结果两项都在中间，和我平时的感觉差不多。", List.of("PARTNERSHIP"), new NewCard("QUIZ", null, scaled.attemptId())), Lang.ZH_HANS).id();
        assertThat(db.sql("select card from post where id = :id").param("id", second).query(String.class).single()).contains("\"scores\":{\"WORRY\":3.0");
        assertThat(community.detail(member(), second, Lang.EN).card().quiz().counts()).allMatch(c -> c.score() == 3.0);

        // 发布前的预览和公开后看到的完全一样
        for (var posted : Map.of(id, result.attemptId(), second, scaled.attemptId()).entrySet()) {
            assertThat(community.previewCard(author, new NewCard("QUIZ", null, posted.getValue()), Lang.EN))
                    .isEqualTo(community.detail(member(), posted.getKey(), Lang.EN).card());
        }
    }

    @Test
    void tarotCardNeedsTodaysDraw() {
        var author = member();
        var req = newPost(UUID.randomUUID().toString(), "LOVE", "SHARE", null, "zh-Hans", "今天抽到的牌",
                "抽到这张牌的时候正好在想他的事情。", List.of("ATTACHMENT"), new NewCard("TAROT", "LOVE", null));
        assertThat(err(() -> community.create(author, req, Lang.ZH_HANS))).isEqualTo("NOT_DRAWN");
        var drawn = tarot.draw(author, TarotService.Theme.LOVE, Lang.ZH_HANS);
        long id = community.create(author, req, Lang.ZH_HANS).id();
        var card = community.detail(member(), id, Lang.EN).card();
        assertThat(card.kind()).isEqualTo("TAROT");
        assertThat(card.tarot().card().code()).isEqualTo(drawn.card().code());
        assertThat(community.previewCard(author, req.card(), Lang.EN)).isEqualTo(card);
    }

    /** 加减题目时忘了升级版本：旧记录的答案和现在的题目对不上，不能按现在的题目重算 */
    @Test
    void anAttemptWithADifferentNumberOfAnswersIsNotRecalculated() {
        var user = member();
        var quiz = quizzes.detail("attachment", user, Lang.ZH_HANS);
        var old = quizzes.submit(quiz.slug(), user, java.util.Collections.nCopies(quiz.questions().size(), 4), quiz.version(), Lang.ZH_HANS);
        db.sql("update quiz_attempt set answers = '4,4', counts = 'WORRY:5/1' where id = :id").param("id", old.attemptId()).update();
        quizzes.submit(quiz.slug(), user, java.util.Collections.nCopies(quiz.questions().size(), 2), quiz.version(), Lang.ZH_HANS);

        assertThat(err(() -> quizzes.attempt(old.attemptId(), user, Lang.ZH_HANS))).isEqualTo("QUIZ_VERSION_CHANGED");
        var history = quizzes.history(quiz.slug(), user, Lang.ZH_HANS);
        assertThat(history.attempts()).extracting(a -> a.comparable()).containsExactly(true, false);
        assertThat(history.comparison()).isNull();
    }

    @Test
    void blockingHidesPostsAndStopsReplies() {
        var a = member();
        var b = member();
        long postOfA = community.create(a, help("最近工作压力好大，下班只想躺着"), Lang.ZH_HANS).id();
        long postOfB = community.create(b, help("周末去镰仓走了走，心情好多了"), Lang.ZH_HANS).id();
        community.block(b, community.profile(a).nickname(), true);
        assertThat(community.list(b, "recommended", null, null, null, 0)).extracting(CommunityService.PostCard::id).doesNotContain(postOfA);
        assertThat(err(() -> community.detail(b, postOfA, Lang.ZH_HANS))).isEqualTo("POST_GONE");
        assertThat(err(() -> community.comment(a, postOfB, new NewComment("真好", null, false)))).isEqualTo("BLOCKED");
    }

    @Test
    void reportGetsACaseNumberAndUpholdingRemovesThePost() {
        var author = member();
        var reporter = member();
        long id = community.create(author, help("最近有点迷茫，不知道要不要换工作"), Lang.ZH_HANS).id();
        var report = community.report(reporter, "POST", id, "SPAM", null);
        assertThat(report.caseNo()).startsWith("R");
        assertThat(community.report(reporter, "POST", id, "SPAM", null).caseNo()).isEqualTo(report.caseNo());
        long reportId = db.sql("select id from community_report where case_no = :c").param("c", report.caseNo()).query(Long.class).single();
        moderation.decideReport(moderator().userId(), reportId, true, "SPAM");
        assertThat(err(() -> community.detail(reporter, id, Lang.ZH_HANS))).isEqualTo("POST_GONE");
    }

    @Test
    void featuresFollowTheReleaseStage() {
        var m1 = new Features(new AppProperties(false, false, 30, 1, false, false));
        var m2 = new Features(new AppProperties(false, false, 30, 2, false, false));
        assertThat(err(m1::requireServices)).isEqualTo("FEATURE_CLOSED");
        m2.requireServices();
        assertThat(err(m2::requireCommunity)).isEqualTo("FEATURE_CLOSED");
        // 第二批占卜（今日一签、星座配对）M2 起开放
        assertThat(err(m1::requireDivinationBatch2)).isEqualTo("FEATURE_CLOSED");
        m2.requireDivinationBatch2();
    }

    @Test
    void opsNeedsAModeratorRole() throws Exception {
        String bearer = login("ops-" + UUID.randomUUID().toString().substring(0, 6) + "@test.example");
        mvc.perform(get("/api/ops/community").header("Authorization", bearer))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(get("/api/community/posts").param("board", "WORK"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("BOARD_CLOSED"));
    }

    @Test
    void moderatorDecisionsNeedAKnownActionAndAReason() throws Exception {
        String email = "modhttp-" + UUID.randomUUID().toString().substring(0, 6) + "@test.example";
        String bearer = login(email);
        var staff = users.findByEmail(email).orElseThrow();
        staff.setRoles("MODERATOR");
        users.save(staff);
        var author = member();
        long id = community.create(author, help("想认识朋友，加我 LINE: abc_123"), Lang.ZH_HANS).id();

        // 驳回不带原因、原因不在列表里、动作拼错，都拒绝，帖子仍待审
        decide(bearer, id, "{\"action\":\"REJECT\"}", "REASON_REQUIRED");
        decide(bearer, id, "{\"action\":\"REJECT\",\"reason\":\"看着不顺眼\"}", "REASON_INVALID");
        decide(bearer, id, "{\"action\":\"REJCT\",\"reason\":\"OFF_PLATFORM\"}", "ACTION_INVALID");
        assertThat(postState(id)[0]).isEqualTo("PENDING");

        mvc.perform(post("/api/ops/posts/" + id).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"REJECT\",\"reason\":\"OFF_PLATFORM\"}"))
                .andExpect(status().isNoContent());
        assertThat(postState(id)).containsExactly("REJECTED", "OFF_PLATFORM");

        // 被版主驳回的帖子，改到自动检查通过也要回到人工审核，再改一次仍然待审
        var fixed = new CommunityService.Edit("想听听大家的经验", "想认识在大阪的朋友，周末可以一起去公园散步", List.of("LIFE_CHANGE"));
        assertThat(community.edit(author, id, fixed).status()).isEqualTo("PENDING");
        assertThat(postState(id)).containsExactly("PENDING", "RESUBMITTED");
        community.edit(author, id, fixed);
        assertThat(postState(id)).containsExactly("PENDING", "RESUBMITTED");

        // 只被自动检查拦下、还没人看过的帖子，删掉联系方式后直接发布
        long auto = community.create(author, help("想找人聊聊，加我 LINE: abc_456"), Lang.ZH_HANS).id();
        assertThat(postState(auto)[0]).isEqualTo("PENDING");
        assertThat(community.edit(author, auto, fixed).status()).isEqualTo("PUBLISHED");
    }

    // ---------- 工具 ----------

    private String[] postState(long id) {
        return db.sql("select status, review_reason from post where id = :id").param("id", id)
                .query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).single();
    }

    // ---------- V4.6：树洞与共鸣（T07-9 至 T07-14） ----------

    @Test
    void reactionsOnlyHoleTakesNoRepliesUntilTheAuthorOpensIt() {
        var author = member();
        var reader = member();
        long id = community.create(author, hole("今天在电车上突然很想哭，忍到下车才哭出来。", "REACTIONS", false, "PUBLIC"), Lang.ZH_HANS).id();
        // T07-9：只收共鸣时，其他人看不到回复入口，也不能回复，只能共鸣
        assertThat(community.detail(reader, id, Lang.ZH_HANS).canReply()).isFalse();
        assertThat(err(() -> community.comment(reader, id, new NewComment("抱抱你", null, false)))).isEqualTo("REPLIES_CLOSED");
        community.react(reader, id, "HUG");
        // 作者自己可以补充
        assertThat(community.comment(author, id, new NewComment("写出来好多了", null, false)).status()).isEqualTo("VISIBLE");

        community.settings(author, id, new Settings(null, "REPLIES"));
        assertThat(community.detail(reader, id, Lang.ZH_HANS).canReply()).isTrue();
        assertThat(community.comment(reader, id, new NewComment("辛苦了，先好好休息", null, false)).status()).isEqualTo("VISIBLE");
        // 只有树洞有回应方式
        long help = community.create(author, help("刚来日本，周末一个人有点难熬"), Lang.ZH_HANS).id();
        assertThat(err(() -> community.settings(author, help, new Settings(null, "REACTIONS")))).isEqualTo("REPLY_MODE_INVALID");
        // 树洞要选心情
        var noMood = new NewPost(UUID.randomUUID().toString(), "JAPAN_LIFE", "HOLE", null, "zh-Hans", "", "有点累", List.of(), null,
                null, "REPLIES", false, null, "PUBLIC");
        assertThat(err(() -> community.create(author, noMood, Lang.ZH_HANS))).isEqualTo("MOOD_REQUIRED");
    }

    @Test
    void reactionsCanBeSwitchedWithdrawnAndHiddenByTheAuthor() {
        var author = member();
        var reader = member();
        long id = community.create(author, help("最近总是很累，周末也缓不过来"), Lang.ZH_HANS).id();
        // T07-10：先抱抱你再改理解你，撤回后两者都不含这个人
        var first = community.react(reader, id, "HUG");
        assertThat(first.counts()).containsEntry("HUG", 1).containsEntry("UNDERSTAND", 0);
        assertThat(first.mine()).isEqualTo("HUG");
        var switched = community.react(reader, id, "UNDERSTAND");
        assertThat(switched.counts()).containsEntry("HUG", 0).containsEntry("UNDERSTAND", 1);
        var withdrawn = community.react(reader, id, null);
        assertThat(withdrawn.counts()).containsEntry("HUG", 0).containsEntry("UNDERSTAND", 0);
        assertThat(withdrawn.mine()).isNull();
        assertThat(err(() -> community.react(reader, id, "LIKE"))).isEqualTo("REACTION_INVALID");
        assertThat(err(() -> community.react(author, id, "HUG"))).isEqualTo("SELF");

        community.react(reader, id, "COMPANY");
        community.settings(author, id, new Settings(true, null));
        var seen = community.detail(reader, id, Lang.ZH_HANS);
        assertThat(seen.reactions()).isNull();
        assertThat(seen.myReaction()).isEqualTo("COMPANY");
        assertThat(community.list(reader, "recommended", null, null, null, 0)).filteredOn(c -> c.id() == id)
                .singleElement().satisfies(c -> assertThat(c.reactions()).isNull());
        assertThat(community.detail(author, id, Lang.ZH_HANS).reactions()).containsEntry("COMPANY", 1);
        community.settings(author, id, new Settings(false, null));
        assertThat(community.detail(reader, id, Lang.ZH_HANS).reactions()).containsEntry("COMPANY", 1);
    }

    @Test
    void reactionsDoNotCountAsRepliesOrChangeTheOrder() {
        var author = member();
        long older = community.create(author, help("和室友作息不一样，怎么开口比较好"), Lang.ZH_HANS).id();
        long newer = community.create(author, help("想换工作，又怕签证的事情来不及"), Lang.ZH_HANS).id();
        for (int i = 0; i < 3; i++) community.react(member(), older, "UNDERSTAND");
        var reader = member();
        // T07-11：共鸣多的帖子不会排前，也不算有效回应
        var ids = community.list(reader, "recommended", null, null, null, 0).stream().map(CommunityService.PostCard::id).toList();
        assertThat(ids.indexOf(newer)).isLessThan(ids.indexOf(older));
        assertThat(waiting(reader)).contains(older);
        assertThat(community.detail(reader, older, Lang.ZH_HANS).replies()).isZero();
        // 共鸣提醒按天合并，只发一条，不写数字
        var notes = db.sql("select params from notification where user_id = :u and kind = 'COMMUNITY_REACTION'")
                .param("u", author.userId()).query(String.class).list();
        assertThat(notes).hasSize(1).allSatisfy(p -> assertThat(p).doesNotContain("3"));
        // 拉黑后对方的共鸣不再计数
        var blocker = member();
        long mine = community.create(blocker, help("一个人去看了烟火大会，有点寂寞"), Lang.ZH_HANS).id();
        var rude = member();
        community.react(rude, mine, "HUG");
        community.block(blocker, community.profile(rude).nickname(), true);
        assertThat(community.detail(blocker, mine, Lang.ZH_HANS).reactions()).containsEntry("HUG", 0);
        assertThat(err(() -> community.react(rude, mine, "HUG"))).isEqualTo("BLOCKED");
    }

    @Test
    void anonymousHoleNeverRevealsTheAuthor() throws Exception {
        var author = member();
        var reader = member();
        String nickname = community.profile(author).nickname();
        community.follow(reader, nickname, true);
        long id = community.create(author, hole("一个人过生日，给自己买了一块蛋糕。其实也挺好的。", "REPLIES", true, "PUBLIC"), Lang.ZH_HANS).id();
        community.comment(author, id, new NewComment("谢谢大家", null, false));
        var reply = community.comment(reader, id, new NewComment("生日快乐", null, false));
        var answer = community.comment(author, id, new NewComment("谢谢你", reply.id(), false));
        assertThat(answer.nickname()).isNull();

        // T07-12：公开接口不返回作者昵称，作者在自己树洞里的评论也用匿名名
        var view = community.detail(reader, id, Lang.ZH_HANS);
        assertThat(view.nickname()).isNull();
        assertThat(view.anonName()).matches("[a-z]+-\\d+");
        assertThat(view.followingAuthor()).isFalse();
        assertThat(view.comments()).filteredOn(CommunityService.CommentView::byAuthor)
                .hasSize(2).allSatisfy(c -> assertThat(c.anonName()).isEqualTo(view.anonName()));
        assertThat(json.writeValueAsString(view)).doesNotContain(nickname);
        assertThat(json.writeValueAsString(community.list(reader, "holes", null, null, null, 0))).doesNotContain(nickname);
        // 关注作者也不会在“关注”里看到匿名树洞
        assertThat(community.list(reader, "following", null, null, null, 0)).extracting(CommunityService.PostCard::id).doesNotContain(id);

        // 版主后台仍能看到账号
        long flagged = community.create(author, hole("想找人聊聊，可以加我 LINE: hole123", "REPLIES", true, "PUBLIC"), Lang.ZH_HANS).id();
        assertThat(moderation.queue("zh-Hans").posts()).filteredOn(q -> q.id() == flagged)
                .singleElement().satisfies(q -> assertThat(q.nickname()).isEqualTo(nickname));

        // 作者可以把回应标记为有帮助，别人不能
        community.helpful(author, reply.id(), true);
        assertThat(community.detail(reader, id, Lang.ZH_HANS).comments()).filteredOn(c -> c.id() == reply.id())
                .singleElement().satisfies(c -> assertThat(c.helpful()).isTrue());
        assertThat(err(() -> community.helpful(reader, reply.id(), true))).isEqualTo("NOT_AUTHOR");
    }

    @Test
    void dayHoleDisappearsForOthersAfter24Hours() {
        var author = member();
        var reader = member();
        clock.freeze();
        clock.advance(Duration.ofHours(-25));
        long id = community.create(author, hole("今天被领导说了几句，心里很难受。", "REPLIES", false, "DAY"), Lang.ZH_HANS).id();
        long stays = community.create(author, hole("今天被领导说了几句，不过说开了。", "REPLIES", false, "PUBLIC"), Lang.ZH_HANS).id();
        clock.reset();
        // T07-13：第 25 小时起列表、直接链接对他人不可见，作者仍可查看和删除
        var holes = community.list(reader, "holes", null, null, null, 0).stream().map(CommunityService.PostCard::id).toList();
        assertThat(holes).doesNotContain(id);
        assertThat(err(() -> community.detail(reader, id, Lang.ZH_HANS))).isEqualTo("POST_GONE");
        assertThat(err(() -> community.react(reader, id, "HUG"))).isEqualTo("POST_GONE");
        assertThat(community.detail(reader, stays, Lang.ZH_HANS).expired()).isFalse();
        var own = community.detail(author, id, Lang.ZH_HANS);
        assertThat(own.expired()).isTrue();
        assertThat(own.canReply()).isFalse();
        assertThat(community.mine(author)).filteredOn(m -> m.id() == id).singleElement().satisfies(m -> assertThat(m.expired()).isTrue());
        community.delete(author, id);
        assertThat(err(() -> community.detail(author, id, Lang.ZH_HANS))).isEqualTo("POST_GONE");
    }

    @Test
    void lateNightHolesAreMarkedAndRiskyOnesWaitForAModerator() {
        var author = member();
        var reader = member();
        atTokyo23();
        var calm = community.create(author, hole("睡不着，听着雨声发呆。", "REACTIONS", false, "PUBLIC"), Lang.ZH_HANS);
        var risky = community.create(author, hole("真的不想活了，好累", "REACTIONS", true, "PUBLIC"), Lang.ZH_HANS);
        clock.reset();
        // T07-14：东京时间 23 点发布带深夜标记；命中风险词先不公开，作者立即看到求助资源
        assertThat(calm.status()).isEqualTo("PUBLISHED");
        assertThat(calm.crisis()).isFalse();
        assertThat(community.detail(reader, calm.id(), Lang.ZH_HANS).lateNight()).isTrue();
        assertThat(risky.status()).isEqualTo("PENDING");
        assertThat(risky.reviewReason()).isEqualTo("CRISIS");
        assertThat(risky.crisis()).isTrue();
        assertThat(err(() -> community.detail(reader, risky.id(), Lang.ZH_HANS))).isEqualTo("POST_GONE");
        // 深夜树洞只在树洞分栏出现
        assertThat(community.list(reader, "recommended", null, null, null, 0)).extracting(CommunityService.PostCard::id).doesNotContain(calm.id());
        assertThat(community.list(reader, "holes", null, null, null, 0)).extracting(CommunityService.PostCard::id).contains(calm.id());
    }

    private void decide(String bearer, long postId, String body, String code) throws Exception {
        mvc.perform(post("/api/ops/posts/" + postId).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(code));
    }

    private List<Long> waiting(Viewer v) {
        return community.list(v, "waiting", null, null, null, 0).stream().map(CommunityService.PostCard::id).toList();
    }

    private static NewPost newPost(String requestId, String board, String kind, String want, String lang, String title, String body,
                                   List<String> tags, NewCard card) {
        return new NewPost(requestId, board, kind, want, lang, title, body, tags, card, null, null, false, null, null);
    }

    private static NewPost hole(String body, String replyMode, boolean anonymous, String visibility) {
        return new NewPost(UUID.randomUUID().toString(), "JAPAN_LIFE", "HOLE", null, "zh-Hans", "", body, List.of(), null,
                "SAD", replyMode, anonymous, null, visibility);
    }

    /** 把冻结的时钟拨到东京时间最近一次（已经过去的）23 点 */
    private void atTokyo23() {
        clock.freeze();
        var tokyo = ZonedDateTime.now(clock).withZoneSameInstant(Times.TOKYO);
        var target = tokyo.withHour(23).withMinute(0).withSecond(0).withNano(0);
        if (target.isAfter(tokyo)) target = target.minusDays(1);
        clock.advance(Duration.between(tokyo, target));
    }

    private static NewPost help(String body) {
        return newPost(UUID.randomUUID().toString(), "JAPAN_LIFE", "HELP", "LISTEN", "zh-Hans", "想听听大家的经验", body,
                List.of("LIFE_CHANGE"), null);
    }

    private Viewer member() {
        var u = users.save(new AppUser("m" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "test", "zh-Hans", times.nowUtc()));
        var v = new Viewer(u.getId(), null);
        community.saveProfile(v, new Profile("用户" + u.getId(), "moon", true));
        return v;
    }

    private Viewer moderator() {
        var u = users.save(new AppUser("mod" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "mod", "zh-Hans", times.nowUtc()));
        u.setRoles("MODERATOR");
        users.save(u);
        return new Viewer(u.getId(), null);
    }

    private String login(String email) throws Exception {
        var start = mvc.perform(post("/api/auth/email/start").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk()).andReturn();
        String code = json.readTree(start.getResponse().getContentAsString()).get("devCode").asString();
        var verified = mvc.perform(post("/api/auth/email/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"acceptTerms\":true}"))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + json.readTree(verified.getResponse().getContentAsString()).get("token").asString();
    }
}
