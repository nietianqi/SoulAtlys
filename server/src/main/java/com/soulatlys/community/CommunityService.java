package com.soulatlys.community;

import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Codes;
import com.soulatlys.common.Features;
import com.soulatlys.common.Json;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.safety.SafetyService;
import com.soulatlys.talk.ServiceRules;
import com.soulatlys.talk.TalkStore;
import com.soulatlys.tarot.TarotService;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 社区（PRD F07）。首版只有文字帖、评论、共鸣和结果卡，不上传图片，不开放陌生人私信。
 * 帖子分问答求助、经验分享和树洞；结果卡是求助或分享帖附带的卡片。
 * 共鸣公开显示数字，但不按共鸣或回应数排序，不设热门榜；共鸣不计入有效回应。
 * “等你回应”列还没有有效回应、或作者说仍想听听的求助帖和愿意收回应的树洞。什么算有效回应、谁能看到什么，都写在 {@link PostRules}。
 * 公开页面只显示社区昵称和头像（匿名树洞只显示匿名名），不暴露账号、支付、预约或登录编号。
 */
@Service
public class CommunityService {

    public record Profile(String nickname, String avatar, boolean notifyReplies) {}

    /** topics 是最近七天的每日话题，今天的在最前 */
    public record Meta(List<Boards.Board> boards, List<String> avatars, List<String> reportReasons, List<String> moods,
                       List<String> reactions, List<String> topics) {}

    public record CardView(String kind, TarotService.SharedCard tarot, String theme, QuizService.SharedQuiz quiz) {}

    /**
     * 列表卡片。匿名树洞的 nickname 为空，只给匿名名；reactions 为共鸣总数，作者隐藏数字时为空；replyMode 只有树洞有。
     * topic 是回答的每日话题；care 是求助状态（见 PostRules.care）；followedUp 表示作者写过后来怎么样了。
     */
    public record PostCard(long id, String board, String kind, String want, String mood, String replyMode, String lang, String title, String excerpt,
                           List<String> tags, String nickname, String anonName, String avatar, boolean lateNight, int replies,
                           Integer reactions, String cardKind, String publishedAt, String topic, String care, boolean followedUp) {}

    public record ReplyTo(long id, String nickname, String anonName, String excerpt) {}

    /**
     * crisis、brief 只在刚发出时可能为 true。crisis：正文命中风险词，前端给写评论的人看求助资源；
     * brief：内容太短，不算接住了对方，帖子仍在等回应。followUp：作者写的后来怎么样了。
     */
    public record CommentView(long id, String nickname, String anonName, String avatar, String role, Long providerId, String body,
                              String status, boolean mine, boolean byAuthor, boolean helpful, ReplyTo replyTo, boolean replyToRemoved,
                              String createdAt, boolean crisis, boolean brief, boolean followUp) {}

    /**
     * mailReply：第一条回应要不要发邮件。只给作者本人，已经有过回应或只收共鸣时为空。
     * companion：有陪伴者领取了、正在写，只告诉作者。support：读者自己写的内容出现过危机信号，给本人看求助资源。
     */
    public record PostView(long id, String board, String kind, String want, String mood, String replyMode, String visibility,
                           boolean lateNight, boolean expired, String lang, String title, String body, List<String> tags,
                           String nickname, String anonName, String avatar, String status, String reviewReason, String publishedAt,
                           int version, CardView card, boolean mine, boolean bookmarked, boolean followingAuthor,
                           boolean canCertifiedReply, boolean canReply, String pendingRevision, int replies, boolean hideCounts,
                           Map<String, Integer> reactions, String myReaction, Boolean mailReply, List<CommentView> comments,
                           String topic, String care, boolean companion, boolean support) {}

    public record NewCard(String kind, String theme, Long attemptId) {}

    /**
     * 发帖。树洞另带心情、回应方式、是否匿名显示（anonName 是发帖页预览时用的匿名名，不合格式时服务端另生成）和可见范围。
     * “仅自己可见”的树洞不经过这里，由前端存为私密心事。mailReply 表示收到第一条回应时另发邮件。
     * topic 不为空时是回答每日话题：按树洞发，板块由话题决定，不用选心情，默认收回应。
     */
    public record NewPost(String requestId, String board, String kind, String want, String lang, String title, String body,
                          List<String> tags, NewCard card, String mood, String replyMode, boolean anonymous, String anonName,
                          String visibility, Boolean mailReply, String topic) {}

    public record Edit(String title, String body, List<String> tags) {}

    public record NewComment(String body, Long replyTo, boolean certified) {}

    /** crisis：正文命中风险词，前端立即给作者看求助资源 */
    public record Created(long id, String status, String reviewReason, boolean crisis) {}

    public record MyPost(long id, String kind, String title, String excerpt, String board, String status, String reviewReason,
                         String revisionStatus, boolean expired, String createdAt, int replies, String topic, String care,
                         boolean followedUp) {}

    public record ReportResult(String caseNo) {}

    /** 作者的帖子设置：隐藏共鸣数字；树洞改回应方式；第一条回应要不要发邮件 */
    public record Settings(Boolean hideCounts, String replyMode, Boolean mailReply) {}

    /** 共鸣：counts 按四种共鸣列出，作者隐藏数字时对他人为空；mine 是读者自己的选择 */
    public record Reactions(Map<String, Integer> counts, String mine) {}

    /** 数据库里的结果卡：只有编号和次数，渲染时按读者语言生成文字 */
    record StoredCard(String kind, String code, String theme, String slug, Map<String, Integer> counts,
                      Map<String, Double> scores, List<String> top) {}

    record PostRow(long id, long authorId, String requestId, String board, String kind, String want, String lang, String title,
                   String body, String tags, String card, String status, String reviewReason, int version,
                   LocalDateTime publishedAt, LocalDateTime createdAt, String mood, String replyMode, String anonName,
                   String visibility, boolean lateNight, boolean hideCounts, boolean mailReply, LocalDateTime answeredAt,
                   String care, String topic) {

        List<String> tagList() {
            return splitTags(tags);
        }

        boolean hole() {
            return "HOLE".equals(kind);
        }

        /** 除了只收共鸣的树洞，都可以收回应 */
        boolean takesReplies() {
            return !hole() || "REPLIES".equals(replyMode);
        }

        /** 希望有人回应的，和 PostRules.ASKS 一致 */
        boolean asks() {
            return topic == null && ("HELP".equals(kind) || (hole() && takesReplies()));
        }

        String careStatus() {
            return PostRules.care(asks(), care, answeredAt != null);
        }
    }

    record CommentRow(long id, long postId, long authorId, Long replyTo, String body, String role, Long providerId, String status,
                      boolean helpful, boolean thanked, LocalDateTime createdAt, boolean effective, boolean followUp,
                      String nickname, String avatar) {}

    /** 作者在公开页面上显示成什么：昵称，或匿名名（头像取匿名名里的编号） */
    record Shown(String nickname, String anonName, String avatar) {

        static Shown of(String anonName, String nickname, String avatar) {
            return anonName == null ? new Shown(nickname, null, avatar) : new Shown(null, anonName, anonAvatar(anonName));
        }
    }

    static final int CERTIFIED_PER_DAY = 10;

    /** “24 小时后不再公开”的树洞，公开满这么多小时后只有作者可见 */
    static final int DAY_HOURS = 24;

    private static final Pattern ANON = Pattern.compile("([a-z]+)-([1-9]\\d?)");

    private static final String COMMENT_COLUMNS =
            "c.id, c.post_id, c.author_id, c.reply_to, c.body, c.role, c.provider_id, c.status, c.helpful, c.thanked, c.created_at,"
                    + " c.effective, c.follow_up, cp.nickname, cp.avatar";

    private final JdbcClient db;
    private final Times times;
    private final Features features;
    private final NotificationService notifications;
    private final TarotService tarot;
    private final QuizService quizzes;
    private final TalkStore talk;
    private final AppUserRepository users;
    private final SafetyService safety;
    private final CommunityAlertService alerts;
    private final WaitingService waiting;
    private final CompanionService companions;

    public CommunityService(JdbcClient db, Times times, Features features, NotificationService notifications, TarotService tarot,
                            QuizService quizzes, TalkStore talk, AppUserRepository users, SafetyService safety,
                            CommunityAlertService alerts, WaitingService waiting, CompanionService companions) {
        this.db = db;
        this.times = times;
        this.features = features;
        this.notifications = notifications;
        this.tarot = tarot;
        this.quizzes = quizzes;
        this.talk = talk;
        this.users = users;
        this.safety = safety;
        this.alerts = alerts;
        this.waiting = waiting;
        this.companions = companions;
    }

    public Meta meta() {
        features.requireCommunity();
        return new Meta(Boards.open(), Boards.AVATARS, Boards.REPORT_REASONS, Boards.MOODS, Boards.REACTIONS,
                Topics.recent(times.today()));
    }

    // ---------- 社区昵称 ----------

    @Transactional(readOnly = true)
    public Profile profile(Viewer viewer) {
        features.requireCommunity();
        return profileOf(viewer.requireUser()).orElse(null);
    }

    Optional<Profile> profileOf(long userId) {
        return db.sql("select nickname, avatar, notify_replies from community_profile where user_id = :u").param("u", userId)
                .query(Profile.class).optional();
    }

    /** 社区单独设置稳定昵称和头像，默认不复用私人资料 */
    @Transactional
    public Profile saveProfile(Viewer viewer, Profile req) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        String nickname = req.nickname() == null ? "" : req.nickname().strip();
        if (nickname.length() < 2 || nickname.length() > 20) throw ApiException.badRequest("NICKNAME_INVALID", "昵称为 2 到 20 个字");
        if (!ContentCheck.check(nickname).isEmpty()) throw ApiException.badRequest("NICKNAME_INVALID", "昵称里不能有联系方式或链接");
        if (!in(Boards.AVATARS, req.avatar())) throw ApiException.badRequest("AVATAR_INVALID", "头像不正确");
        // 同一个人连着保存两次时排队，后一次更新前一次的；不排队的话，MySQL 会因为互相等待而报死锁
        db.sql("select id from app_user where id = :u for update").param("u", userId).query(Long.class).optional();
        long taken = db.sql("select count(*) from community_profile where nickname = :n and user_id <> :u")
                .param("n", nickname).param("u", userId).query(Long.class).single();
        if (taken > 0) throw nicknameTaken();
        try {
            if (!updateProfile(userId, nickname, req)) {
                db.sql("insert into community_profile (user_id, nickname, avatar, notify_replies, created_at) values (:u, :n, :a, :r, :t)")
                        .param("u", userId).param("n", nickname).param("a", req.avatar()).param("r", req.notifyReplies())
                        .param("t", times.nowUtc()).update();
            }
        } catch (DuplicateKeyException e) {
            // 查完之后昵称刚好被别人用了
            throw nicknameTaken();
        }
        return profileOf(userId).orElseThrow();
    }

    private boolean updateProfile(long userId, String nickname, Profile req) {
        return db.sql("update community_profile set nickname = :n, avatar = :a, notify_replies = :r where user_id = :u")
                .param("n", nickname).param("a", req.avatar()).param("r", req.notifyReplies()).param("u", userId).update() > 0;
    }

    private static ApiException nicknameTaken() {
        return ApiException.conflict("NICKNAME_TAKEN", "这个昵称已经有人用了");
    }

    // ---------- 列表 ----------

    /**
     * 列表按发布时间倒序，不按共鸣或回应数排序。tab：recommended 推荐（不含深夜树洞）、waiting 等你回应、
     * following 关注（不含匿名树洞，免得把匿名帖和作者关联起来）、holes 树洞。
     * 只有“等你回应”例外：先列和读者界面语言相同的，再把一条回应都没有的放前面，再按等得最久排；发出超过 14 天的放最后。
     * 到期的树洞对他人不再出现。mood 只看某种心情的树洞；topic 只看某个每日话题的回答，此时不分 tab。
     */
    @Transactional(readOnly = true)
    public List<PostCard> list(Viewer viewer, String tab, String board, String lang, String tag, String mood, String topic, int page,
                               Lang uiLang) {
        features.requireCommunity();
        long me = viewer.loggedIn() ? viewer.userId() : -1;
        if ("following".equals(tab) && me < 0) throw ApiException.unauthorized();
        if (board != null && Boards.openBoard(board).isEmpty()) throw ApiException.notFound("BOARD_CLOSED", "这个板块暂未开放");
        var sql = new StringBuilder("""
                select p.id, p.board, p.kind, p.want, p.mood, p.reply_mode, p.lang, p.title, p.body, p.tags, p.card, p.published_at, p.anon_name,
                p.late_night, p.hide_counts, p.topic, p.care, p.answered_at, cp.nickname, cp.avatar,
                (select count(*) from post_comment c where c.post_id = p.id and c.status = 'VISIBLE' and c.author_id <> p.author_id) as replies,
                (select count(*) from post_reaction r where r.post_id = p.id) as reactions,
                (select count(*) from post_comment c where c.post_id = p.id and c.status = 'VISIBLE' and c.follow_up = true) as updates
                from post p join community_profile cp on cp.user_id = p.author_id
                where p.board in (:boards) and""").append(PostRules.PUBLIC).append(PostRules.NOT_BLOCKED);
        Map<String, Object> params = new HashMap<>();
        params.put("boards", Boards.open().stream().map(Boards.Board::code).toList());
        params.put("me", me);
        params.put("cutoff", cutoff());
        if (board != null) {
            sql.append(" and p.board = :board");
            params.put("board", board);
        }
        if (lang != null && Lang.fromTag(lang).isPresent()) {
            sql.append(" and p.lang = :lang");
            params.put("lang", lang);
        }
        if (tag != null && tag.matches("[A-Z_]{2,20}")) {
            sql.append(" and concat(',', p.tags, ',') like :tag");
            params.put("tag", "%," + tag + ",%");
        }
        if (mood != null && Boards.MOODS.contains(mood)) {
            sql.append(" and p.mood = :mood");
            params.put("mood", mood);
        }
        String order = " p.published_at desc, p.id desc";
        if (topic != null) {
            sql.append(" and p.topic = :topic");
            params.put("topic", topic);
        } else switch (tab == null ? "recommended" : tab) {
            // 等你回应：别人发的、想收到回应的（自己的不列，深夜树洞仍只在树洞分栏）
            case "waiting" -> {
                sql.append(" and p.author_id <> :me").append(PostRules.NOT_NIGHT).append(PostRules.WANTS_REPLY);
                order = WaitingService.STALE_LAST + " case when p.lang = :ui then 0 else 1 end, case when p.answered_at is null then 0 else 1 end,"
                        + WaitingService.LONGEST_FIRST;
                params.put("more", times.nowUtc().minusDays(PostRules.MORE_DAYS));
                params.put("ui", uiLang.tag());
                params.put("fresh", waiting.fresh());
            }
            case "following" -> sql.append(PostRules.NOT_NIGHT)
                    .append(" and p.anon_name is null and p.author_id in (select followee_id from community_follow where follower_id = :me)");
            // 话题的回答有自己的页面，不混进树洞
            case "holes" -> sql.append(" and p.kind = 'HOLE' and p.topic is null");
            default -> sql.append(PostRules.NOT_NIGHT);
        }
        sql.append(" order by").append(order).append(" limit 20 offset :offset");
        params.put("offset", Math.max(0, page) * 20);
        return db.sql(sql.toString()).params(params).query(CommunityService::cardOf).list();
    }

    private static PostCard cardOf(ResultSet rs, int i) throws SQLException {
        String card = rs.getString("card");
        var shown = Shown.of(rs.getString("anon_name"), rs.getString("nickname"), rs.getString("avatar"));
        return new PostCard(rs.getLong("id"), rs.getString("board"), rs.getString("kind"), rs.getString("want"), rs.getString("mood"),
                rs.getString("reply_mode"), rs.getString("lang"), rs.getString("title"), excerpt(rs.getString("body"), 60), splitTags(rs.getString("tags")),
                shown.nickname(), shown.anonName(), shown.avatar(), rs.getBoolean("late_night"), rs.getInt("replies"),
                rs.getBoolean("hide_counts") ? null : rs.getInt("reactions"),
                card == null ? null : Json.read(card, StoredCard.class).kind(),
                Times.iso(rs.getObject("published_at", LocalDateTime.class)), rs.getString("topic"),
                PostRules.care(asks(rs), rs.getString("care"), rs.getObject("answered_at") != null), rs.getInt("updates") > 0);
    }

    /** 和 PostRules.ASKS 一致 */
    private static boolean asks(ResultSet rs) throws SQLException {
        return rs.getString("topic") == null
                && ("HELP".equals(rs.getString("kind")) || ("HOLE".equals(rs.getString("kind")) && "REPLIES".equals(rs.getString("reply_mode"))));
    }

    // ---------- 详情 ----------

    @Transactional(readOnly = true)
    public PostView detail(Viewer viewer, long id, Lang lang) {
        features.requireCommunity();
        long me = viewer.loggedIn() ? viewer.userId() : -1;
        var p = post(id).orElseThrow(CommunityService::gone);
        boolean mine = p.authorId() == me;
        if (!"PUBLISHED".equals(p.status()) && !(mine && List.of("PENDING", "REJECTED", "SUSPENDED").contains(p.status()))) throw gone();
        boolean expired = expired(p, cutoff());
        // 到期的树洞只有作者本人能看
        if (expired && !mine) throw gone();
        if (blockedEither(me, p.authorId())) throw gone();
        var author = profileOf(p.authorId()).orElseThrow(CommunityService::gone);
        var shown = Shown.of(p.anonName(), author.nickname(), author.avatar());

        var comments = db.sql("select " + COMMENT_COLUMNS + """
                         from post_comment c join community_profile cp on cp.user_id = c.author_id
                        where c.post_id = :p order by c.created_at, c.id""")
                .param("p", id).query(CommentRow.class).list();
        Map<Long, CommentRow> byId = new LinkedHashMap<>();
        comments.forEach(c -> byId.put(c.id(), c));
        // 有危机信号时，整页都不出现预约入口；现在不接单的咨询师也不放链接，免得点进去是空的
        var atRisk = alerts.atRisk(id);
        List<CommentView> views = new ArrayList<>();
        for (var c : comments) {
            boolean own = c.authorId() == me;
            if (!("VISIBLE".equals(c.status()) || (own && "PENDING".equals(c.status())))) continue;
            if (blockedEither(me, c.authorId())) continue;
            ReplyTo replyTo = null;
            boolean removed = false;
            if (c.replyTo() != null) {
                var target = byId.get(c.replyTo());
                if (target != null && "VISIBLE".equals(target.status()) && !blockedEither(me, target.authorId())) {
                    var who = commenter(p, target);
                    replyTo = new ReplyTo(target.id(), who.nickname(), who.anonName(), excerpt(target.body(), 40));
                } else {
                    // 原评论删除后保留回复结构，去掉对原评论的引用
                    removed = true;
                }
            }
            boolean bookable = c.providerId() != null && atRisk.isEmpty()
                    && talk.provider(c.providerId()).filter(x -> x.sellable(times.today())).isPresent();
            views.add(view(p, c, own, replyTo, removed, bookable, false));
        }
        int replies = (int) comments.stream().filter(c -> "VISIBLE".equals(c.status()) && c.authorId() != p.authorId()).count();
        boolean bookmarked = me > 0 && exists("select count(*) from post_bookmark where user_id = :a and post_id = :b", me, id);
        // 匿名树洞不能从帖子关注作者
        boolean following = me > 0 && p.anonName() == null
                && exists("select count(*) from community_follow where follower_id = :a and followee_id = :b", me, p.authorId());
        String revision = mine ? db.sql("select status from post_revision where post_id = :p order by id desc limit 1")
                .param("p", id).query(String.class).optional().orElse(null) : null;
        boolean open = "PUBLISHED".equals(p.status()) && !expired;
        // 作者暂停回应后，只有作者自己和版主能写
        boolean canReply = open && (mine || (p.takesReplies() && (!"PAUSED".equals(p.care()) || moderator(me))));
        Boolean mailReply = mine && p.takesReplies() && p.answeredAt() == null && !expired ? p.mailReply() : null;
        var reactions = reactions(p, me);
        return new PostView(p.id(), p.board(), p.kind(), p.want(), p.mood(), p.replyMode(), p.visibility(), p.lateNight(),
                mine && expired, p.lang(), p.title(), p.body(), p.tagList(), shown.nickname(), shown.anonName(), shown.avatar(),
                p.status(), mine ? p.reviewReason() : null, Times.iso(p.publishedAt()), p.version(), renderCard(p.card(), lang), mine,
                bookmarked, following, open && me > 0 && canCertify(me, p), canReply, revision, replies, p.hideCounts(),
                reactions.counts(), reactions.mine(), mailReply, views, p.topic(), p.careStatus(), mine && companions.claimed(id),
                atRisk.contains(me));
    }

    private boolean moderator(long userId) {
        return userId > 0 && users.findById(userId).map(u -> u.hasRole("MODERATOR")).orElse(false);
    }

    /** 评论者显示成什么：匿名树洞里作者本人的评论也用匿名名 */
    private static Shown commenter(PostRow p, CommentRow c) {
        return c.authorId() == p.authorId() ? Shown.of(p.anonName(), c.nickname(), c.avatar()) : new Shown(c.nickname(), null, c.avatar());
    }

    private static CommentView view(PostRow p, CommentRow c, boolean own, ReplyTo replyTo, boolean removed, boolean bookable, boolean crisis) {
        var who = commenter(p, c);
        return new CommentView(c.id(), who.nickname(), who.anonName(), who.avatar(), c.role(),
                bookable ? c.providerId() : null, c.body(), c.status(), own, c.authorId() == p.authorId(),
                c.helpful(), replyTo, removed, Times.iso(c.createdAt()), crisis, false, c.followUp());
    }

    private CardView renderCard(String json, Lang lang) {
        if (json == null) return null;
        var c = Json.read(json, StoredCard.class);
        if ("TAROT".equals(c.kind())) {
            var theme = c.theme() == null ? null : TarotService.Theme.valueOf(c.theme());
            return tarot.sharedCard(c.code(), theme, lang).map(t -> new CardView("TAROT", t, c.theme(), null)).orElse(null);
        }
        return quizzes.sharedCard(c.slug(), c.counts(), c.scores(), c.top(), lang).map(q -> new CardView("QUIZ", null, null, q)).orElse(null);
    }

    // ---------- 发帖与修改 ----------

    /**
     * 发帖。同一个 requestId 重试只创建一帖。自动检查命中时进入待审，交对应语种版主。
     * 命中风险词时告诉前端给作者看求助资源，并提醒值班客服；东京时间 22 点至 5 点命中的帖子先不公开，等版主确认。
     */
    @Transactional
    public Created create(Viewer viewer, NewPost req, Lang uiLang) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        if (profileOf(userId).isEmpty()) throw ApiException.conflict("NICKNAME_REQUIRED", "请先设置社区昵称");
        if (req.requestId() == null || !req.requestId().matches("[\\w-]{8,40}")) throw ApiException.badRequest("REQUEST_ID_INVALID", "缺少请求编号");
        var existing = db.sql("select * from post where author_id = :u and request_id = :r").param("u", userId).param("r", req.requestId())
                .query(PostRow.class).optional();
        if (existing.isPresent()) {
            var e = existing.get();
            return new Created(e.id(), e.status(), e.reviewReason(), safety.crisis(e.title() + "\n" + e.body()));
        }

        var topic = req.topic() == null ? null : Topics.find(req.topic()).filter(t -> "HOLE".equals(req.kind()))
                .orElseThrow(() -> ApiException.badRequest("TOPIC_INVALID", "找不到这个话题"));
        var board = Boards.openBoard(topic == null ? req.board() : topic.board())
                .orElseThrow(() -> ApiException.notFound("BOARD_CLOSED", "这个板块暂未开放"));
        if (!in(Boards.KINDS, req.kind())) throw ApiException.badRequest("KIND_INVALID", "请选择帖子类型");
        boolean hole = "HOLE".equals(req.kind());
        String want = "HELP".equals(req.kind()) ? req.want() : null;
        if ("HELP".equals(req.kind()) && !in(List.of("LISTEN", "ADVICE", "SIMILAR"), want)) {
            throw ApiException.badRequest("WANT_REQUIRED", "求助帖请选择想要倾听、建议还是相似经历");
        }
        String mood = null;
        String replyMode = null;
        String anonName = null;
        String visibility = "PUBLIC";
        if (hole) {
            mood = topic == null ? req.mood() : null;
            if (topic == null && !in(Boards.MOODS, mood)) throw ApiException.badRequest("MOOD_REQUIRED", "请选择此刻的心情");
            replyMode = req.replyMode() != null ? req.replyMode() : topic == null ? "REACTIONS" : "REPLIES";
            if (!in(Boards.REPLY_MODES, replyMode)) throw ApiException.badRequest("REPLY_MODE_INVALID", "请选择想收到什么");
            visibility = req.visibility() == null ? "PUBLIC" : req.visibility();
            if (!in(List.of("PUBLIC", "DAY"), visibility)) throw ApiException.badRequest("VISIBILITY_INVALID", "请选择谁能看到");
            if (req.anonymous()) anonName = anonName(req.anonName());
        }
        if (req.lang() == null || Lang.fromTag(req.lang()).isEmpty()) throw ApiException.badRequest("LANG_INVALID", "请确认原文语言");
        String title = title(req.kind(), req.title());
        String body = body(req.kind(), req.body());
        String tags = tags(board, req.tags(), hole);
        // 树洞不附结果卡
        String card = hole ? null : storeCard(viewer, req.card(), uiLang);

        var now = times.nowUtc();
        boolean night = lateNight(now);
        boolean crisis = safety.crisis(title + "\n" + body);
        String reason = reviewReason(title, body, crisis, night);
        String status = reason == null ? "PUBLISHED" : "PENDING";
        var key = new GeneratedKeyHolder();
        db.sql("""
                        insert into post (author_id, request_id, board, kind, want, lang, title, body, tags, card, status, review_reason,
                        version, published_at, created_at, updated_at, mood, reply_mode, anon_name, visibility, late_night, hide_counts, mail_reply, topic)
                        values (:u, :r, :b, :k, :w, :l, :title, :body, :tags, :card, :s, :reason, 1, :pub, :t, :t, :mood, :mode, :anon, :vis, :night, false, :mail, :topic)""")
                .param("u", userId).param("r", req.requestId()).param("b", board.code()).param("k", req.kind()).param("w", want)
                .param("l", req.lang()).param("title", title).param("body", body).param("tags", tags).param("card", card)
                .param("s", status).param("reason", reason).param("pub", reason == null ? now : null).param("t", now)
                .param("mood", mood).param("mode", replyMode).param("anon", anonName).param("vis", visibility)
                // 话题的回答是聊大家都看得到的问题，不标成深夜树洞；深夜命中危机词仍然先不公开
                .param("night", hole && night && topic == null).param("mail", Boolean.TRUE.equals(req.mailReply()))
                .param("topic", topic == null ? null : topic.code())
                .update(key, "id");
        long id = key.getKey().longValue();
        if (crisis) alerts.raise(id, null, CommunityAlertService.Source.WORDS);
        return new Created(id, status, reason, crisis);
    }

    /** 深夜命中风险词排在最前，其次是联系方式等自动检查结果；都没有则直接公开 */
    private static String reviewReason(String title, String body, boolean crisis, boolean night) {
        if (crisis && night) return "CRISIS";
        var flags = ContentCheck.check(title, body);
        return flags.isEmpty() ? null : flags.getFirst().name();
    }

    /** 发布前预览结果卡。生成和显示都与正式发布相同，预览里看到的就是会公开的内容 */
    @Transactional(readOnly = true)
    public CardView previewCard(Viewer viewer, NewCard card, Lang lang) {
        features.requireCommunity();
        viewer.requireUser();
        var view = renderCard(storeCard(viewer, card, lang), lang);
        if (view == null) throw ApiException.badRequest("CARD_INVALID", "结果卡不正确");
        return view;
    }

    private static TarotService.Theme theme(String name) {
        if (name == null) return null;
        try {
            return TarotService.Theme.valueOf(name);
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("CARD_INVALID", "结果卡不正确");
        }
    }

    /** 结果卡在服务端生成：每日一牌只有牌面和提问；情境测评有各做法的次数，维度测评有各方面的平均分，都不含答题记录和心事 */
    private String storeCard(Viewer viewer, NewCard card, Lang lang) {
        if (card == null) return null;
        if ("TAROT".equals(card.kind())) {
            var today = tarot.today(viewer, theme(card.theme()), lang);
            return Json.write(new StoredCard("TAROT", today.card().code(), card.theme(), null, null, null, null));
        }
        if ("QUIZ".equals(card.kind()) && card.attemptId() != null) {
            var result = quizzes.attempt(card.attemptId(), viewer, lang);
            Map<String, Integer> counts = new LinkedHashMap<>();
            result.counts().forEach(c -> counts.put(c.key(), c.count()));
            Map<String, Double> scores = null;
            if ("SCALE".equals(result.kind())) {
                scores = new LinkedHashMap<>();
                for (var c : result.counts()) scores.put(c.key(), c.score());
            }
            return Json.write(new StoredCard("QUIZ", null, null, result.slug(), counts, scores, result.top()));
        }
        throw ApiException.badRequest("CARD_INVALID", "结果卡不正确");
    }

    /**
     * 修改。公开帖创建新版本重新审核，通过前只展示旧合规版；待审或被驳回的帖子直接改后重提。
     */
    @Transactional
    public Created edit(Viewer viewer, long id, Edit req) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        var p = post(id).filter(x -> x.authorId() == userId).orElseThrow(CommunityService::gone);
        var board = Boards.openBoard(p.board()).orElseThrow(() -> ApiException.notFound("BOARD_CLOSED", "这个板块暂未开放"));
        String title = title(p.kind(), req.title());
        String body = body(p.kind(), req.body());
        String tags = tags(board, req.tags(), p.hole());
        var now = times.nowUtc();
        boolean crisis = safety.crisis(title + "\n" + body);
        String reason = reviewReason(title, body, crisis, lateNight(now));
        switch (p.status()) {
            case "PUBLISHED" -> {
                db.sql("update post_revision set status = 'REJECTED', reason = 'SUPERSEDED', decided_at = :t where post_id = :p and status = 'PENDING'")
                        .param("t", now).param("p", id).update();
                db.sql("insert into post_revision (post_id, title, body, tags, status, reason, created_at, decided_at) values (:p, :ti, :b, :tg, :s, :r, :t, :d)")
                        .param("p", id).param("ti", title).param("b", body).param("tg", tags)
                        .param("s", reason == null ? "APPROVED" : "PENDING").param("r", reason).param("t", now)
                        .param("d", reason == null ? now : null).update();
                if (reason == null) applyRevision(id, title, body, tags, now);
                if (crisis) alerts.raise(id, null, CommunityAlertService.Source.WORDS);
                return new Created(id, reason == null ? "PUBLISHED" : "REVISION_PENDING", reason, crisis);
            }
            case "PENDING", "REJECTED", "SUSPENDED" -> {
                // 只有自动检查拦下、还没人看过的帖子，改到检查通过后可以直接发布；
                // 版主驳回或暂停过的帖子，改完一律回到人工审核，避免绕过版主的决定
                boolean humanDecided = !"PENDING".equals(p.status()) || "RESUBMITTED".equals(p.reviewReason());
                String status = reason == null && !humanDecided ? "PUBLISHED" : "PENDING";
                String why = humanDecided ? "RESUBMITTED" : reason;
                db.sql("""
                                update post set title = :ti, body = :b, tags = :tg, status = :s, review_reason = :r, version = version + 1,
                                published_at = coalesce(published_at, :pub), updated_at = :t where id = :id""")
                        .param("ti", title).param("b", body).param("tg", tags).param("s", status).param("r", why)
                        .param("pub", "PUBLISHED".equals(status) ? now : null).param("t", now).param("id", id).update();
                if (crisis) alerts.raise(id, null, CommunityAlertService.Source.WORDS);
                return new Created(id, status, why, crisis);
            }
            default -> throw gone();
        }
    }

    void applyRevision(long postId, String title, String body, String tags, LocalDateTime now) {
        db.sql("update post set title = :ti, body = :b, tags = :tg, version = version + 1, updated_at = :t where id = :id")
                .param("ti", title).param("b", body).param("tg", tags).param("t", now).param("id", postId).update();
    }

    /** 作者设置：隐藏或显示共鸣数字；树洞在“只收共鸣”和“也收回应”之间切换；第一条回应要不要发邮件 */
    @Transactional
    public void settings(Viewer viewer, long id, Settings req) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        var p = post(id).filter(x -> x.authorId() == userId && !List.of("DELETED", "REMOVED").contains(x.status()))
                .orElseThrow(CommunityService::gone);
        if (req.replyMode() != null && (!p.hole() || !in(Boards.REPLY_MODES, req.replyMode()))) {
            throw ApiException.badRequest("REPLY_MODE_INVALID", "只有树洞可以设置回应方式");
        }
        if (req.hideCounts() != null) {
            db.sql("update post set hide_counts = :h where id = :id").param("h", req.hideCounts()).param("id", id).update();
        }
        if (req.replyMode() != null) {
            db.sql("update post set reply_mode = :m where id = :id").param("m", req.replyMode()).param("id", id).update();
        }
        if (req.mailReply() != null) {
            db.sql("update post set mail_reply = :m where id = :id").param("m", req.mailReply()).param("id", id).update();
        }
    }

    /**
     * 作者说现在怎么样：MORE 仍想听听，HELPED 已得到帮助，PAUSED 暂停回应，OPEN 恢复成没有选过。
     * 只有作者能确认得到了帮助，收到回应不会自动变成这个状态。
     */
    @Transactional
    public void care(Viewer viewer, long id, String care) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        var p = open(id);
        if (p.authorId() != userId) throw gone();
        if (!p.asks() || !in(List.of("OPEN", "MORE", "HELPED", "PAUSED"), care)) throw ApiException.badRequest("CARE_INVALID", "这条帖子不能这样设置");
        db.sql("update post set care = :c, care_at = :t where id = :id").param("c", care).param("t", times.nowUtc()).param("id", id).update();
        if ("HELPED".equals(care) || "PAUSED".equals(care)) companions.done(id);
    }

    /** 删帖同时隐藏详情、评论和搜索结果，旧链接提示不可用。到期的树洞作者仍可删除 */
    @Transactional
    public void delete(Viewer viewer, long id) {
        long userId = viewer.requireUser();
        int n = db.sql("update post set status = 'DELETED', updated_at = :t where id = :id and author_id = :u and status <> 'DELETED'")
                .param("t", times.nowUtc()).param("id", id).param("u", userId).update();
        if (n == 0) throw gone();
    }

    /** 我的帖子。不列累计共鸣（T07-11），只列回应数 */
    @Transactional(readOnly = true)
    public List<MyPost> mine(Viewer viewer) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        return db.sql("""
                        select p.id, p.kind, p.title, p.body, p.board, p.status, p.review_reason, p.created_at, p.topic, p.care, p.answered_at, p.reply_mode,
                        (select count(*) from post_comment c where c.post_id = p.id and c.status in ('VISIBLE', 'PENDING') and c.follow_up = true) as updates,
                        (p.visibility = 'DAY' and p.published_at is not null and p.published_at <= :cutoff) as expired,
                        (select r.status from post_revision r where r.post_id = p.id order by r.id desc limit 1) as revision_status,
                        (select count(*) from post_comment c where c.post_id = p.id and c.status = 'VISIBLE' and c.author_id <> p.author_id) as replies
                        from post p where p.author_id = :u and p.status <> 'DELETED' order by p.created_at desc limit 100""")
                .param("u", userId).param("cutoff", cutoff())
                .query((rs, i) -> new MyPost(rs.getLong("id"), rs.getString("kind"), rs.getString("title"), excerpt(rs.getString("body"), 40),
                        rs.getString("board"), rs.getString("status"), rs.getString("review_reason"), rs.getString("revision_status"),
                        rs.getBoolean("expired"), Times.iso(rs.getObject("created_at", LocalDateTime.class)), rs.getInt("replies"),
                        rs.getString("topic"), PostRules.care(asks(rs), rs.getString("care"), rs.getObject("answered_at") != null),
                        rs.getInt("updates") > 0))
                .list();
    }

    // ---------- 共鸣 ----------

    /**
     * 共鸣：每人每帖一种，可改选（kind 换一种）或撤回（kind 为空）。不能给自己的帖子共鸣。
     * 共鸣不计入有效回应，不影响排序。作者当天第一次收到共鸣时发一条站内提醒，不写数字。
     */
    @Transactional
    public Reactions react(Viewer viewer, long postId, String kind) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        var p = open(postId);
        if (p.authorId() == userId) throw ApiException.badRequest("SELF", "不能给自己的帖子共鸣");
        if (blockedEither(userId, p.authorId())) throw ApiException.conflict("BLOCKED", "你们之间不能互动");
        if (kind == null) {
            db.sql("delete from post_reaction where post_id = :p and user_id = :u").param("p", postId).param("u", userId).update();
        } else {
            if (!in(Boards.REACTIONS, kind)) throw ApiException.badRequest("REACTION_INVALID", "共鸣类型不正确");
            if (!setReaction(postId, userId, kind)) {
                try {
                    db.sql("insert into post_reaction (post_id, user_id, kind, created_at) values (:p, :u, :k, :t)")
                            .param("p", postId).param("u", userId).param("k", kind).param("t", times.nowUtc()).update();
                    notifyReaction(p);
                } catch (DuplicateKeyException e) {
                    // 同一人几乎同时点了两次：按后一次改选处理
                    setReaction(postId, userId, kind);
                }
            }
        }
        return reactions(p, userId);
    }

    private boolean setReaction(long postId, long userId, String kind) {
        return db.sql("update post_reaction set kind = :k where post_id = :p and user_id = :u")
                .param("k", kind).param("p", postId).param("u", userId).update() > 0;
    }

    /** 四种共鸣的数字（作者隐藏时对他人为空）和读者自己的选择 */
    Reactions reactions(PostRow p, long viewerId) {
        String mine = viewerId < 0 ? null : db.sql("select kind from post_reaction where post_id = :p and user_id = :u")
                .param("p", p.id()).param("u", viewerId).query(String.class).optional().orElse(null);
        if (p.hideCounts() && p.authorId() != viewerId) return new Reactions(null, mine);
        Map<String, Integer> counts = new LinkedHashMap<>();
        Boards.REACTIONS.forEach(k -> counts.put(k, 0));
        db.sql("select kind, count(*) as n from post_reaction where post_id = :p group by kind").param("p", p.id())
                .query((rs, i) -> Map.entry(rs.getString("kind"), rs.getInt("n"))).list()
                .forEach(e -> counts.computeIfPresent(e.getKey(), (k, v) -> e.getValue()));
        return new Reactions(counts, mine);
    }

    /** 共鸣提醒按天合并：东京日期里只发第一条，只写“有人回应了你” */
    private void notifyReaction(PostRow p) {
        if (!wantsNotice(p.authorId())) return;
        long sent = db.sql("select count(*) from notification where user_id = :u and kind = 'COMMUNITY_REACTION' and created_at >= :d")
                .param("u", p.authorId()).param("d", Times.tokyoStartUtc(times.today())).query(Long.class).single();
        if (sent == 0) notifications.send(p.authorId(), "COMMUNITY_REACTION", Map.of(), "/community/me", false);
    }

    // ---------- 评论 ----------

    /**
     * 评论。认证咨询师可以用认证身份回应求助帖：不诊断、不报价、不留联系方式或站外链接，提交时拦截；每天最多 10 条（拟定）。
     * 版主的回复标记为运营回应，暖心陪伴者的回复带陪伴者标识。普通评论命中自动检查时先进入待审。
     * “只收共鸣”的树洞只有作者本人可以补充；作者暂停回应时，除了作者只有版主能写。
     * 命中风险词时照常发出，同时提醒值班客服，并让前端给写的人看求助资源。
     */
    @Transactional
    public CommentView comment(Viewer viewer, long postId, NewComment req) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        profileOf(userId).orElseThrow(() -> ApiException.conflict("NICKNAME_REQUIRED", "请先设置社区昵称"));
        var p = open(postId);
        if (blockedEither(userId, p.authorId())) throw ApiException.conflict("BLOCKED", "你们之间不能互动");
        if (!p.takesReplies() && p.authorId() != userId) {
            throw ApiException.conflict("REPLIES_CLOSED", "这条树洞只收共鸣");
        }
        boolean moderator = moderator(userId);
        if ("PAUSED".equals(p.care()) && p.authorId() != userId && !moderator) {
            throw ApiException.conflict("REPLIES_PAUSED", "作者暂时不收新的回应");
        }
        CommentRow target = null;
        if (req.replyTo() != null) {
            target = commentRow(req.replyTo()).filter(c -> c.postId() == postId && "VISIBLE".equals(c.status()))
                    .orElseThrow(() -> ApiException.notFound("COMMENT_NOT_FOUND", "原评论已不可用"));
            if (blockedEither(userId, target.authorId())) throw ApiException.conflict("BLOCKED", "你们之间不能互动");
        }
        String body = clean(req.body(), 1, 1000, "COMMENT_INVALID", "评论为 1 到 1000 个字");
        var flags = ContentCheck.check(body);
        var now = times.nowUtc();
        String role = "USER";
        Long providerId = null;
        String status = flags.isEmpty() ? "VISIBLE" : "PENDING";
        if (req.certified()) {
            if (!canCertify(userId, p)) throw ApiException.conflict("CERTIFIED_NOT_ALLOWED", "只有认证咨询师可以用认证身份回应求助帖");
            if (flags.contains(ContentCheck.Flag.CONTACT) || flags.contains(ContentCheck.Flag.LINK)) {
                throw ApiException.badRequest("CONTACT_NOT_ALLOWED", "认证回应里不能留联系方式或站外链接");
            }
            long today = db.sql("select count(*) from post_comment where author_id = :u and role = 'COUNSELOR' and created_at >= :d")
                    .param("u", userId).param("d", Times.tokyoStartUtc(times.today())).query(Long.class).single();
            if (today >= CERTIFIED_PER_DAY) throw ApiException.conflict("CERTIFIED_LIMIT", "今天的认证回应已达上限");
            role = "COUNSELOR";
            providerId = talk.providerOfUser(userId).orElseThrow().id();
        } else if (moderator) {
            role = "MODERATOR";
            status = "VISIBLE";
        } else if (p.authorId() != userId && companions.active(userId)) {
            role = "COMPANION";
        }
        // 太短的回应照常发出，但不算接住了对方，帖子仍在等
        boolean effective = ContentCheck.meaningful(body);
        // 先认领再写评论：两个人同时回应时，后一个在这里等，不会互相锁住
        boolean first = "VISIBLE".equals(status) && effective && claimFirstReply(p, userId);
        var key = new GeneratedKeyHolder();
        db.sql("""
                        insert into post_comment (post_id, author_id, reply_to, body, role, provider_id, status, helpful, created_at, effective)
                        values (:p, :u, :r, :b, :role, :pid, :s, false, :t, :e)""")
                .param("p", postId).param("u", userId).param("r", req.replyTo()).param("b", body).param("role", role)
                .param("pid", providerId).param("s", status).param("t", now).param("e", effective).update(key, "id");
        if ("VISIBLE".equals(status)) notifyReply(p, target, userId, first);
        if (effective) companions.replied(postId, userId);
        var saved = commentRow(key.getKey().longValue()).orElseThrow();
        boolean crisis = safety.crisis(body);
        if (crisis) alerts.raise(postId, saved.id(), CommunityAlertService.Source.WORDS);
        ReplyTo replyTo = null;
        if (target != null) {
            var who = commenter(p, target);
            replyTo = new ReplyTo(target.id(), who.nickname(), who.anonName(), excerpt(target.body(), 40));
        }
        return sent(view(p, saved, true, replyTo, false, false, crisis), !effective && p.asks() && p.authorId() != userId);
    }

    private static CommentView sent(CommentView c, boolean brief) {
        return new CommentView(c.id(), c.nickname(), c.anonName(), c.avatar(), c.role(), c.providerId(), c.body(), c.status(), c.mine(),
                c.byAuthor(), c.helpful(), c.replyTo(), c.replyToRemoved(), c.createdAt(), c.crisis(), brief, c.followUp());
    }

    /**
     * 后来怎么样了：作者在自己公开的帖子下写后续，告诉有效回应过的人。到期的树洞不能写，也不会因此重新公开。
     * 自动检查和危机提醒与评论相同。
     */
    @Transactional
    public CommentView followUp(Viewer viewer, long postId, String text) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        var p = open(postId);
        if (p.authorId() != userId) throw gone();
        String body = clean(text, 2, 1000, "COMMENT_INVALID", "后续为 2 到 1000 个字");
        String status = ContentCheck.check(body).isEmpty() ? "VISIBLE" : "PENDING";
        var key = new GeneratedKeyHolder();
        db.sql("""
                        insert into post_comment (post_id, author_id, body, role, status, helpful, created_at, effective, follow_up)
                        values (:p, :u, :b, 'USER', :s, false, :t, false, true)""")
                .param("p", postId).param("u", userId).param("b", body).param("s", status).param("t", times.nowUtc()).update(key, "id");
        if ("VISIBLE".equals(status)) notifyFollowUp(p);
        var saved = commentRow(key.getKey().longValue()).orElseThrow();
        boolean crisis = safety.crisis(body);
        if (crisis) alerts.raise(postId, saved.id(), CommunityAlertService.Source.WORDS);
        return view(p, saved, true, null, false, false, crisis);
    }

    /** 告诉有效回应过的人有了后续：和回复提醒用同一个开关，同一帖每人每天最多一条，不写内容 */
    void notifyFollowUp(PostRow p) {
        var helpers = db.sql("select distinct c.author_id from post p join post_comment c on c.post_id = p.id where p.id = :p and" + PostRules.EFFECTIVE)
                .param("p", p.id()).query(Long.class).list();
        String link = "/community/p/" + p.id();
        for (long to : helpers) {
            if (!wantsNotice(to)) continue;
            long sent = db.sql("select count(*) from notification where user_id = :u and kind = 'COMMUNITY_UPDATE' and link = :l and created_at >= :d")
                    .param("u", to).param("l", link).param("d", Times.tokyoStartUtc(times.today())).query(Long.class).single();
            if (sent == 0) notifications.send(to, "COMMUNITY_UPDATE", Map.of("postId", String.valueOf(p.id())), link, false);
        }
    }

    private Optional<CommentRow> commentRow(long id) {
        return db.sql("select " + COMMENT_COLUMNS + " from post_comment c join community_profile cp on cp.user_id = c.author_id where c.id = :id")
                .param("id", id).query(CommentRow.class).optional();
    }

    /** 记下第一条有效回应的时间；只有真正的第一条返回 true。调用前先确认内容算有效 */
    boolean claimFirstReply(PostRow p, long from) {
        if (p.authorId() == from || p.answeredAt() != null) return false;
        return db.sql("update post set answered_at = :t where id = :id and answered_at is null")
                .param("t", times.nowUtc()).param("id", p.id()).update() == 1;
    }

    /**
     * 回复提醒：站内，可关闭；不显示回复正文。作者发帖时选了邮件的，第一条回应另发一封邮件，之后的只发站内；
     * 既然单独选了邮件，即使关掉了站内回复提醒，这一条也照发。
     */
    void notifyReply(PostRow p, CommentRow target, long from, boolean first) {
        if (p.authorId() != from) {
            boolean mail = first && p.mailReply();
            if (mail || wantsNotice(p.authorId())) replyNotice(p.authorId(), p.id(), mail);
        }
        if (target != null && target.authorId() != from && target.authorId() != p.authorId() && wantsNotice(target.authorId())) {
            replyNotice(target.authorId(), p.id(), false);
        }
    }

    private void replyNotice(long to, long postId, boolean mail) {
        notifications.send(to, "COMMUNITY_REPLY", Map.of("postId", String.valueOf(postId)), "/community/p/" + postId, mail);
    }

    private boolean wantsNotice(long userId) {
        return profileOf(userId).map(Profile::notifyReplies).orElse(false);
    }

    /** 作者把别人的回应标记为“有帮助”，可以取消。第一次标记时告诉回应的人，取消再标记不重复通知 */
    @Transactional
    public void helpful(Viewer viewer, long commentId, boolean on) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        var c = commentRow(commentId).filter(x -> "VISIBLE".equals(x.status()))
                .orElseThrow(() -> ApiException.notFound("COMMENT_NOT_FOUND", "找不到这条评论"));
        var p = post(c.postId()).filter(x -> "PUBLISHED".equals(x.status())).orElseThrow(CommunityService::gone);
        if (p.authorId() != userId) throw ApiException.conflict("NOT_AUTHOR", "只有帖子作者可以标记有帮助");
        if (c.authorId() == userId) throw ApiException.badRequest("SELF", "不能标记自己的回应");
        db.sql("update post_comment set helpful = :h where id = :id").param("h", on).param("id", commentId).update();
        if (on && !c.thanked() && db.sql("update post_comment set thanked = true where id = :id and thanked = false").param("id", commentId).update() == 1
                && wantsNotice(c.authorId())) {
            notifications.send(c.authorId(), "COMMUNITY_HELPFUL", Map.of("postId", String.valueOf(p.id())), "/community/p/" + p.id(), false);
        }
    }

    /** 评论只支持删除重发 */
    @Transactional
    public void deleteComment(Viewer viewer, long id) {
        long userId = viewer.requireUser();
        var parent = db.sql("select post_id, status from post_comment where id=:i and author_id=:u for update")
                .param("i", id).param("u", userId)
                .query((rs, i) -> Map.entry(rs.getLong(1), rs.getString(2))).optional()
                .orElseThrow(() -> ApiException.notFound("COMMENT_NOT_FOUND", "找不到这条评论"));
        int n = db.sql("update post_comment set status = 'DELETED' where id = :id and author_id = :u and status in ('VISIBLE', 'PENDING')")
                .param("id", id).param("u", userId).update();
        if (n == 0) throw ApiException.notFound("COMMENT_NOT_FOUND", "找不到这条评论");
        if ("VISIBLE".equals(parent.getValue())) PostRules.refreshAnswered(db, parent.getKey());
    }

    /** 社区答疑只看资质有效、并且开了答疑权限；现在能不能接预约是另一回事 */
    private boolean canCertify(long userId, PostRow p) {
        if (!"HELP".equals(p.kind()) || p.authorId() == userId) return false;
        return talk.providerOfUser(userId)
                .filter(x -> x.kindEnum() == ServiceRules.Kind.COUNSELOR && x.certifiedReply() && x.qualified(times.today()))
                .isPresent();
    }

    // ---------- 收藏、关注、拉黑、举报 ----------

    @Transactional
    public void bookmark(Viewer viewer, long postId, boolean on) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        if (on) open(postId);
        else post(postId).orElseThrow(CommunityService::gone);
        db.sql("delete from post_bookmark where user_id = :u and post_id = :p").param("u", userId).param("p", postId).update();
        if (on) {
            db.sql("insert into post_bookmark (user_id, post_id, created_at) values (:u, :p, :t) on duplicate key update created_at = :t")
                    .param("u", userId).param("p", postId).param("t", times.nowUtc()).update();
        }
    }

    @Transactional(readOnly = true)
    public List<PostCard> bookmarks(Viewer viewer) {
        long userId = viewer.requireUser();
        var cutoff = cutoff();
        var ids = db.sql("select post_id from post_bookmark where user_id = :u order by created_at desc limit 100")
                .param("u", userId).query(Long.class).list();
        return ids.stream().map(id -> post(id).filter(p -> "PUBLISHED".equals(p.status()))
                        .filter(p -> p.authorId() == userId || !expired(p, cutoff))
                        .filter(p -> !blockedEither(userId, p.authorId())).map(this::card).orElse(null))
                .filter(java.util.Objects::nonNull).toList();
    }

    private PostCard card(PostRow p) {
        var a = profileOf(p.authorId()).orElseThrow();
        var shown = Shown.of(p.anonName(), a.nickname(), a.avatar());
        int replies = db.sql("select count(*) from post_comment where post_id = :p and status = 'VISIBLE' and author_id <> :a")
                .param("p", p.id()).param("a", p.authorId()).query(Integer.class).single();
        int reactions = db.sql("select count(*) from post_reaction where post_id = :p").param("p", p.id()).query(Integer.class).single();
        return new PostCard(p.id(), p.board(), p.kind(), p.want(), p.mood(), p.replyMode(), p.lang(), p.title(), excerpt(p.body(), 60), p.tagList(),
                shown.nickname(), shown.anonName(), shown.avatar(), p.lateNight(), replies, p.hideCounts() ? null : reactions,
                p.card() == null ? null : Json.read(p.card(), StoredCard.class).kind(), Times.iso(p.publishedAt()),
                p.topic(), p.careStatus(), db.sql("select count(*) from post_comment where post_id = :p and status = 'VISIBLE' and follow_up = true")
                .param("p", p.id()).query(Long.class).single() > 0);
    }

    /** 关注、拉黑都以社区昵称指代对方，不暴露账号编号 */
    @Transactional
    public void follow(Viewer viewer, String nickname, boolean on) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        long other = userOfNickname(nickname);
        if (other == userId) throw ApiException.badRequest("SELF", "不能关注自己");
        db.sql("delete from community_follow where follower_id = :a and followee_id = :b").param("a", userId).param("b", other).update();
        if (on) {
            if (blockedEither(userId, other)) throw ApiException.conflict("BLOCKED", "你们之间不能互动");
            db.sql("insert into community_follow (follower_id, followee_id, created_at) values (:a, :b, :t) on duplicate key update created_at = :t")
                    .param("a", userId).param("b", other).param("t", times.nowUtc()).update();
        }
    }

    /**
     * 拉黑后双方不能新增互动，列表隐藏对方内容，取消相互关注，双方给对方帖子的共鸣也不再计数。
     * 作者看不到对方的回应了，这些回应也不再算数：帖子没有别的有效回应时重新等；解除拉黑后恢复。
     */
    @Transactional
    public void block(Viewer viewer, String nickname, boolean on) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        long other = userOfNickname(nickname);
        if (other == userId) throw ApiException.badRequest("SELF", "不能拉黑自己");
        db.sql("delete from community_block where user_id = :a and blocked_id = :b").param("a", userId).param("b", other).update();
        if (on) {
            db.sql("insert into community_block (user_id, blocked_id, created_at) values (:a, :b, :t) on duplicate key update created_at = :t")
                    .param("a", userId).param("b", other).param("t", times.nowUtc()).update();
            db.sql("delete from community_follow where (follower_id = :a and followee_id = :b) or (follower_id = :b and followee_id = :a)")
                    .param("a", userId).param("b", other).update();
            db.sql("""
                            delete from post_reaction where (user_id = :a and post_id in (select id from post where author_id = :b))
                            or (user_id = :b and post_id in (select id from post where author_id = :a))""")
                    .param("a", userId).param("b", other).update();
            companions.separate(userId, other);
        }
        db.sql("""
                        select distinct p.id from post p join post_comment c on c.post_id = p.id where p.status <> 'DELETED'
                        and ((p.author_id = :a and c.author_id = :b) or (p.author_id = :b and c.author_id = :a))""")
                .param("a", userId).param("b", other).query(Long.class).list().forEach(id -> PostRules.refreshAnswered(db, id));
    }

    @Transactional(readOnly = true)
    public List<String> blocked(Viewer viewer) {
        long userId = viewer.requireUser();
        return db.sql("select cp.nickname from community_block b join community_profile cp on cp.user_id = b.blocked_id where b.user_id = :u")
                .param("u", userId).query(String.class).list();
    }

    /**
     * 举报：返回案件编号。同一人对同一内容的未结案件不重复创建。不公开举报者。
     * “可能有危险”（前端的“我担心 TA 的安全”）另外提醒值班客服；之前为别的原因举报过的，把那个案件升级，编号不变。
     */
    @Transactional
    public ReportResult report(Viewer viewer, String targetType, long targetId, String reason, String note) {
        features.requireCommunity();
        long userId = viewer.requireUser();
        if (!in(List.of("POST", "COMMENT"), targetType)) throw ApiException.badRequest("TARGET_INVALID", "举报对象不正确");
        if (!in(Boards.REPORT_REASONS, reason)) throw ApiException.badRequest("REASON_INVALID", "请选择举报理由");
        boolean onPost = "POST".equals(targetType);
        long postId = onPost ? targetId : db.sql("select post_id from post_comment where id = :id and status = 'VISIBLE'").param("id", targetId)
                .query(Long.class).optional().orElseThrow(CommunityService::gone);
        // 同一条帖子（含它的回应）的举报排队处理：连点两次不会开出两个案件，几个人同时担心也只提醒值班的人一次
        db.sql("select id from post where id = :p for update").param("p", postId).query(Long.class).optional();
        open(postId);
        String more = note == null || note.isBlank() ? null : note.strip().substring(0, Math.min(500, note.strip().length()));
        boolean danger = "DANGER".equals(reason);
        if (danger) alerts.raise(postId, onPost ? null : targetId, CommunityAlertService.Source.REPORT);
        record Open(long id, String caseNo) {}
        // 加锁之前可能已经留下重复的案件，取最早的一个
        var open = db.sql("select id, case_no from community_report where reporter_id = :u and target_type = :t and target_id = :id and status = 'OPEN' order by id limit 1")
                .param("u", userId).param("t", targetType).param("id", targetId).query(Open.class).optional();
        if (open.isPresent()) {
            if (danger) {
                db.sql("update community_report set reason = 'DANGER', note = coalesce(:n, note) where id = :id")
                        .param("n", more).param("id", open.get().id()).update();
            }
            return new ReportResult(open.get().caseNo());
        }
        var now = times.nowUtc();
        String caseNo = Codes.next('R', now);
        db.sql("""
                        insert into community_report (case_no, reporter_id, target_type, target_id, reason, note, status, created_at)
                        values (:c, :u, :t, :id, :r, :n, 'OPEN', :now)""")
                .param("c", caseNo).param("u", userId).param("t", targetType).param("id", targetId).param("r", reason)
                .param("n", more).param("now", now).update();
        return new ReportResult(caseNo);
    }

    // ---------- 内部 ----------

    Optional<PostRow> post(long id) {
        return db.sql("select * from post where id = :id").param("id", id).query(PostRow.class).optional();
    }

    /** 可以互动的帖子：已公开且没有到期 */
    private PostRow open(long id) {
        var cutoff = cutoff();
        return post(id).filter(x -> "PUBLISHED".equals(x.status()) && !expired(x, cutoff)).orElseThrow(CommunityService::gone);
    }

    private LocalDateTime cutoff() {
        return times.nowUtc().minusHours(DAY_HOURS);
    }

    /** 选了“24 小时后不再公开”、公开已满 24 小时的树洞 */
    static boolean expired(PostRow p, LocalDateTime cutoff) {
        return "DAY".equals(p.visibility()) && p.publishedAt() != null && !p.publishedAt().isAfter(cutoff);
    }

    /** 东京时间 22 点至次日 5 点 */
    static boolean lateNight(LocalDateTime utc) {
        int hour = utc.atOffset(ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO).getHour();
        return hour >= 22 || hour < 5;
    }

    /** 匿名名是“头像编号-数字”，前端按语言显示成“月亮旅人 · 37”这样的名字。发帖页预览时选好的沿用，格式不对就另生成 */
    static String anonName(String candidate) {
        if (candidate != null) {
            var m = ANON.matcher(candidate);
            if (m.matches() && Boards.AVATARS.contains(m.group(1))) return candidate;
        }
        var r = ThreadLocalRandom.current();
        return Boards.AVATARS.get(r.nextInt(Boards.AVATARS.size())) + "-" + (1 + r.nextInt(99));
    }

    static String anonAvatar(String anonName) {
        return anonName.substring(0, anonName.indexOf('-'));
    }

    private long userOfNickname(String nickname) {
        return db.sql("select user_id from community_profile where nickname = :n").param("n", nickname).query(Long.class).optional()
                .orElseThrow(() -> ApiException.notFound("NICKNAME_NOT_FOUND", "找不到这个昵称"));
    }

    boolean blockedEither(long a, long b) {
        if (a < 0 || b < 0 || a == b) return false;
        return db.sql("select count(*) from community_block where (user_id = :a and blocked_id = :b) or (user_id = :b and blocked_id = :a)")
                .param("a", a).param("b", b).query(Long.class).single() > 0;
    }

    /** List.of 的 contains(null) 会抛异常，这里先判空 */
    private static boolean in(List<String> allowed, String value) {
        return value != null && allowed.contains(value);
    }

    private boolean exists(String sql, long a, long b) {
        return db.sql(sql).param("a", a).param("b", b).query(Long.class).single() > 0;
    }

    /** 求助和分享要 1 到 3 个本板块的话题标签；树洞可以不选 */
    private static String tags(Boards.Board board, List<String> tags, boolean optional) {
        List<String> list = tags == null ? List.of() : tags;
        if ((list.isEmpty() && !optional) || list.size() > 3 || list.stream().distinct().count() != list.size()
                || !board.tags().containsAll(list)) {
            throw ApiException.badRequest("TAGS_INVALID", "请选 1 到 3 个本板块的话题标签");
        }
        return String.join(",", list);
    }

    /** 求助和分享的标题 4 到 60 个字；树洞可以不写标题 */
    private static String title(String kind, String title) {
        if ("HOLE".equals(kind)) {
            String t = title == null ? "" : title.strip();
            return t.isEmpty() ? "" : clean(t, 1, 60, "TITLE_INVALID", "标题最多 60 个字");
        }
        return clean(title, 4, 60, "TITLE_INVALID", "标题为 4 到 60 个字");
    }

    private static String body(String kind, String body) {
        return "HOLE".equals(kind)
                ? clean(body, 2, 2000, "BODY_INVALID", "树洞为 2 到 2000 个字")
                : clean(body, 10, 4000, "BODY_INVALID", "正文为 10 到 4000 个字");
    }

    private static String clean(String text, int min, int max, String code, String message) {
        String t = text == null ? "" : text.strip();
        if (t.codePointCount(0, t.length()) < min || t.codePointCount(0, t.length()) > max) throw ApiException.badRequest(code, message);
        return t;
    }

    static String excerpt(String text, int max) {
        String t = text.replaceAll("\\s+", " ").strip();
        return t.length() <= max ? t : t.substring(0, max) + "…";
    }

    private static List<String> splitTags(String tags) {
        return tags == null || tags.isBlank() ? List.of() : Arrays.asList(tags.split(","));
    }

    static ApiException gone() {
        return ApiException.notFound("POST_GONE", "这条内容已不可用");
    }
}
