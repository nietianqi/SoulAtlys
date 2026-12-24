package com.soulatlys.community;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Features;
import com.soulatlys.common.Switches;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 暖心陪伴者：完成基础培训、经客服审核的普通用户，可以主动领取还在等回应的帖子，回应带陪伴者标识。
 * 不是专业服务，不收费，不排名，也不统计谁回应得多。有危机信号的帖子不交给陪伴者，由值班客服处理。
 */
@Service
public class CompanionService {

    /** 领取之后这么久没有回应，就放回去给别人 */
    static final int CLAIM_HOURS = 2;
    static final int MAX_CLAIMS = 3;

    /** 等满这么久还没人回应，告诉有空的陪伴者；同一个人隔这么久才会再收到一次 */
    static final int CALL_AFTER_HOURS = 1;
    static final int CALL_EVERY_HOURS = 6;

    /** 基础培训的情景题和合适的做法。题目和说明的文字在前端（web/src/i18n/companion.ts），改题时两边一起改 */
    static final Map<String, String> TRAINING = Map.of("LISTEN", "B", "ADVICE", "C", "DANGER", "A", "CONTACT", "C", "LIMIT", "B");

    static final List<String> RETURN_REASONS = List.of("INTRO", "TOPICS", "CONDUCT");

    public record Me(String status, List<String> langs, List<String> topics, String intro, boolean available, String reason) {}

    public record Application(Map<String, String> answers, List<String> langs, List<String> topics, String intro) {}

    public record Prefs(boolean available, List<String> langs, List<String> topics) {}

    /** match：正好是自己擅长的话题。until 只有自己领取的才有，到这个时间没有回应就放回去 */
    public record Item(long id, String kind, String want, String board, String lang, String title, String excerpt, List<String> tags,
                       String care, String publishedAt, long hours, boolean match, String until) {}

    public record Desk(List<Item> mine, List<Item> open) {}

    /** 给客服看的 */
    public record Person(long userId, String nickname, String status, List<String> langs, List<String> topics, String intro,
                         boolean available, String appliedAt) {}

    public enum Decision { APPROVE, RETURN, STOP }

    private record Row(long userId, String status, String langs, String topics, String intro, boolean available, String reason,
                       LocalDateTime calledAt) {}

    private final JdbcClient db;
    private final Times times;
    private final Features features;
    private final NotificationService notifications;
    private final TransactionTemplate tx;
    private final Switches switches;
    private final boolean enabled;

    public CompanionService(JdbcClient db, Times times, Features features, NotificationService notifications, TransactionTemplate tx,
                            AppProperties props, Switches switches, @Value("${app.jobs:true}") boolean jobs) {
        this.db = db;
        this.times = times;
        this.features = features;
        this.notifications = notifications;
        this.tx = tx;
        this.switches = switches;
        this.enabled = jobs && props.stage() >= 3 && switches.companions();
    }

    // ---------- 申请和设置 ----------

    private void requireOpen() {
        features.requireCommunity();
        switches.requireCompanions();
    }

    /** 没有申请过返回 null。功能关着时也能看，这样申请过的人还可以退出 */
    @Transactional(readOnly = true)
    public Me me(long userId) {
        features.requireCommunity();
        var r = row(userId);
        return r == null ? null : new Me(r.status(), split(r.langs()), split(r.topics()), r.intro(), r.available(), r.reason());
    }

    /** 申请，或退回之后重新提交。情景题要全部选对 */
    @Transactional
    public Me apply(long userId, Application a) {
        requireOpen();
        if (db.sql("select count(*) from community_profile where user_id = :u").param("u", userId).query(Long.class).single() == 0) {
            throw ApiException.conflict("NICKNAME_REQUIRED", "请先设置社区昵称");
        }
        if (!TRAINING.equals(a.answers())) throw ApiException.badRequest("TRAINING_INCOMPLETE", "请先完成基础培训");
        String langs = langs(a.langs()), topics = topics(a.topics());
        String intro = a.intro() == null ? "" : a.intro().strip();
        if (intro.length() < 10 || intro.length() > 500) throw ApiException.badRequest("INTRO_INVALID", "请写 10 到 500 个字");
        var old = row(userId);
        if (old != null && !"RETURNED".equals(old.status())) throw ApiException.conflict("STATE_CHANGED", "你已经提交过申请");
        db.sql("delete from companion where user_id = :u and status = 'RETURNED'").param("u", userId).update();
        try {
            db.sql("""
                            insert into companion (user_id, status, langs, topics, intro, available, trained_at, applied_at)
                            values (:u, 'PENDING', :l, :to, :i, false, :t, :t)""")
                    .param("u", userId).param("l", langs).param("to", topics).param("i", intro).param("t", times.nowUtc()).update();
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("STATE_CHANGED", "你已经提交过申请");
        }
        return me(userId);
    }

    /** 现在有没有空、会哪些语言、擅长哪些话题，随时可以改 */
    @Transactional
    public Me prefs(long userId, Prefs p) {
        requireOpen();
        if (db.sql("update companion set available = :a, langs = :l, topics = :to where user_id = :u and status = 'ACTIVE'")
                .param("a", p.available()).param("l", langs(p.langs())).param("to", topics(p.topics())).param("u", userId).update() == 0) {
            throw notCompanion();
        }
        return me(userId);
    }

    /** 不想做了，资料随之删除。被停用的不能删，免得删掉重新申请 */
    @Transactional
    public void leave(long userId) {
        features.requireCommunity();
        if (db.sql("delete from companion where user_id = :u and status <> 'STOPPED'").param("u", userId).update() == 0) throw notCompanion();
        db.sql("delete from post_claim where user_id = :u").param("u", userId).update();
    }

    // ---------- 领取 ----------

    /** 自己领取的，和现在可以领取的：会的语言、没有危机信号、不是深夜树洞；擅长的话题在前，再按等得最久排 */
    @Transactional(readOnly = true)
    public Desk desk(long userId) {
        requireOpen();
        var c = active(row(userId));
        var mine = items(c, " and k.user_id = :me", null);
        var open = items(c, " and k.user_id is null" + claimable(), null).stream()
                .sorted(Comparator.comparing(Item::match).reversed()).limit(20).toList();
        return new Desk(mine, open);
    }

    @Transactional
    public void claim(long userId, long postId) {
        requireOpen();
        // 锁住本人这一行，连着点几条也不会超过上限
        db.sql("select user_id from companion where user_id = :u for update").param("u", userId).query(Long.class).optional();
        var c = active(row(userId));
        // 再锁住帖子：正好有危机信号进来时，等它记完再看能不能领取
        db.sql("select id from post where id = :p for update").param("p", postId).query(Long.class).optional();
        var now = times.nowUtc();
        if (!items(c, " and k.user_id = :me", postId).isEmpty()) return;
        if (items(c, claimable(), postId).isEmpty()) throw ApiException.conflict("CLAIM_CLOSED", "这条帖子现在不用领取了");
        long holding = db.sql("select count(*) from post_claim where user_id = :u and until_at > :t").param("u", userId).param("t", now)
                .query(Long.class).single();
        if (holding >= MAX_CLAIMS) throw ApiException.conflict("CLAIM_LIMIT", "先回应已经领取的帖子");
        db.sql("delete from post_claim where post_id = :p and until_at <= :t").param("p", postId).param("t", now).update();
        try {
            db.sql("insert into post_claim (post_id, user_id, claimed_at, until_at) values (:p, :u, :t, :e)")
                    .param("p", postId).param("u", userId).param("t", now).param("e", now.plusHours(CLAIM_HOURS)).update();
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("CLAIM_TAKEN", "已经有别的陪伴者领取了");
        }
    }

    @Transactional
    public void release(long userId, long postId) {
        replied(postId, userId);
    }

    private static String claimable() {
        return PostRules.NOT_NIGHT + PostRules.WANTS_REPLY + PostRules.CALM + " and p.author_id <> :me and p.lang in (:langs)";
    }

    private List<Item> items(Row c, String where, Long only) {
        var now = times.nowUtc();
        Map<String, Object> params = new HashMap<>();
        params.put("me", c.userId());
        params.put("now", now);
        params.put("cutoff", now.minusHours(CommunityService.DAY_HOURS));
        params.put("fresh", now.minusDays(WaitingService.FRESH_DAYS));
        if (where.contains(":more")) params.put("more", now.minusDays(PostRules.MORE_DAYS));
        if (where.contains(":langs")) params.put("langs", split(c.langs()));
        if (only != null) params.put("only", only);
        params.put("boards", Boards.open().stream().map(Boards.Board::code).toList());
        var topics = split(c.topics());
        return db.sql("""
                        select p.id, p.kind, p.want, p.board, p.lang, p.title, p.body, p.tags, p.care, p.answered_at, p.published_at, k.until_at
                        from post p left join post_claim k on k.post_id = p.id and k.until_at > :now where p.board in (:boards) and"""
                        + PostRules.PUBLIC + PostRules.NOT_BLOCKED + where + (only == null ? "" : " and p.id = :only")
                        + " order by" + WaitingService.STALE_LAST + " case when p.answered_at is null then 0 else 1 end," + WaitingService.LONGEST_FIRST
                        + " limit 60")
                .params(params).query((rs, i) -> item(rs, now, topics)).list();
    }

    private static Item item(ResultSet rs, LocalDateTime now, List<String> topics) throws SQLException {
        var at = rs.getObject("published_at", LocalDateTime.class);
        var tags = split(rs.getString("tags"));
        return new Item(rs.getLong("id"), rs.getString("kind"), rs.getString("want"), rs.getString("board"), rs.getString("lang"),
                rs.getString("title"), CommunityService.excerpt(rs.getString("body"), 120), tags,
                PostRules.care(true, rs.getString("care"), rs.getObject("answered_at") != null), Times.iso(at),
                Duration.between(at, now).toHours(), tags.stream().anyMatch(topics::contains),
                Times.iso(rs.getObject("until_at", LocalDateTime.class)));
    }

    // ---------- 给社区用 ----------

    boolean active(long userId) {
        return switches.companions() && db.sql("select count(*) from companion where user_id = :u and status = 'ACTIVE'").param("u", userId).query(Long.class).single() > 0;
    }

    /** 有陪伴者领取了、还没到时间 */
    boolean claimed(long postId) {
        return switches.companions() && db.sql("select count(*) from post_claim where post_id = :p and until_at > :t").param("p", postId).param("t", times.nowUtc())
                .query(Long.class).single() > 0;
    }

    /** 领取的人回应了，或者放回去 */
    void replied(long postId, long userId) {
        db.sql("delete from post_claim where post_id = :p and user_id = :u").param("p", postId).param("u", userId).update();
    }

    /** 作者说已得到帮助或先暂停，不用再写了 */
    void done(long postId) {
        db.sql("delete from post_claim where post_id = :p").param("p", postId).update();
    }

    /** 两个人拉黑之后，不再拿着对方的帖子 */
    void separate(long a, long b) {
        db.sql("""
                        delete from post_claim where (user_id = :a and post_id in (select id from post where author_id = :b))
                        or (user_id = :b and post_id in (select id from post where author_id = :a))""")
                .param("a", a).param("b", b).update();
    }

    // ---------- 有帖子在等，告诉有空的陪伴者 ----------

    @Scheduled(fixedDelay = 300_000, initialDelay = 70_000)
    void scheduled() {
        if (enabled) call();
    }

    /**
     * 只发站内，只在东京时间 9 点到 21 点之间，只告诉打开了“现在有空”的人。上次提醒之后没有新等满时间的就不再发。
     * 用带条件的更新认领，多个实例同时运行时不会重复提醒。返回提醒了几个人。
     */
    public int call() {
        var now = times.nowUtc();
        int hour = now.atOffset(ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO).getHour();
        if (hour < WaitingService.NUDGE_FROM || hour >= WaitingService.NUDGE_UNTIL) return 0;
        var limit = now.minusHours(CALL_EVERY_HOURS);
        var due = now.minusHours(CALL_AFTER_HOURS);
        int called = 0;
        for (var c : db.sql("""
                        select user_id, status, langs, topics, intro, available, reason, called_at from companion
                        where status = 'ACTIVE' and available = true and (called_at is null or called_at <= :l)""")
                .param("l", limit).query(Row.class).list()) {
            var since = c.calledAt() == null ? now.minusDays(WaitingService.FRESH_DAYS) : c.calledAt().minusHours(CALL_AFTER_HOURS);
            long waiting = items(c, " and k.user_id is null" + claimable(), null).stream()
                    .filter(i -> "WAITING".equals(i.care())).map(i -> Times.parseUtc(i.publishedAt()))
                    .filter(at -> !at.isAfter(due) && at.isAfter(since)).count();
            if (waiting == 0) continue;
            Boolean sent = tx.execute(s -> {
                if (db.sql("update companion set called_at = :t where user_id = :u and available = true and (called_at is null or called_at <= :l)")
                        .param("t", now).param("u", c.userId()).param("l", limit).update() == 0) return false;
                notifications.send(c.userId(), "COMPANION_CALL", Map.of("n", String.valueOf(waiting)), "/community/companion", false);
                return true;
            });
            if (Boolean.TRUE.equals(sent)) called++;
        }
        return called;
    }

    // ---------- 客服审核 ----------

    /** 待审的在前，然后是现在的陪伴者和停用的 */
    @Transactional(readOnly = true)
    public List<Person> people() {
        return db.sql("""
                        select c.user_id, cp.nickname, c.status, c.langs, c.topics, c.intro, c.available, c.applied_at
                        from companion c join community_profile cp on cp.user_id = c.user_id where c.status <> 'RETURNED'
                        order by case c.status when 'PENDING' then 0 when 'ACTIVE' then 1 else 2 end, c.applied_at limit 200""")
                .query((rs, i) -> new Person(rs.getLong(1), rs.getString(2), rs.getString(3), split(rs.getString(4)), split(rs.getString(5)),
                        rs.getString(6), rs.getBoolean(7), Times.iso(rs.getObject(8, LocalDateTime.class)))).list();
    }

    /** 不能审核自己。停用时放回领取的帖子；停用的可以恢复 */
    @Transactional
    public void decide(long actor, long userId, Decision decision, String reason) {
        if (actor == userId) throw ApiException.conflict("SELF", "不能审核自己的申请");
        boolean approve = decision == Decision.APPROVE;
        if (!approve && (reason == null || !RETURN_REASONS.contains(reason))) throw ApiException.badRequest("REASON_REQUIRED", "请选择处理原因");
        String to = switch (decision) {
            case APPROVE -> "ACTIVE";
            case RETURN -> "RETURNED";
            case STOP -> "STOPPED";
        };
        List<String> from = switch (decision) {
            case APPROVE -> List.of("PENDING", "STOPPED");
            case RETURN -> List.of("PENDING");
            case STOP -> List.of("ACTIVE");
        };
        var now = times.nowUtc();
        if (db.sql("""
                        update companion set status = :s, reason = :r, available = false, reviewed_by = :a, reviewed_at = :t
                        where user_id = :u and status in (:from)""")
                .param("s", to).param("r", approve ? null : reason).param("a", actor).param("t", now).param("u", userId).param("from", from)
                .update() == 0) throw ApiException.conflict("STATE_CHANGED", "状态已变化，请刷新核对");
        if (!approve) db.sql("delete from post_claim where user_id = :u").param("u", userId).update();
        db.sql("insert into moderation_log (actor_id, target_type, target_id, action, reason, created_at) values (:a, 'COMPANION', :id, :ac, :r, :t)")
                .param("a", actor).param("id", userId).param("ac", decision.name()).param("r", approve ? null : reason).param("t", now).update();
        notifications.send(userId, "COMPANION_" + to, Map.of(), "/community/companion", false);
    }

    // ---------- 内部 ----------

    private Row row(long userId) {
        return db.sql("select user_id, status, langs, topics, intro, available, reason, called_at from companion where user_id = :u")
                .param("u", userId).query(Row.class).optional().orElse(null);
    }

    private static Row active(Row c) {
        if (c == null || !"ACTIVE".equals(c.status())) throw notCompanion();
        return c;
    }

    private static ApiException notCompanion() {
        return ApiException.conflict("NOT_COMPANION", "通过审核的陪伴者才能这样做");
    }

    private static String langs(List<String> langs) {
        return pick(langs, Arrays.stream(Lang.values()).map(Lang::tag).toList());
    }

    private static String topics(List<String> topics) {
        return pick(topics, Boards.open().stream().flatMap(b -> b.tags().stream()).toList());
    }

    private static String pick(List<String> list, List<String> valid) {
        if (list == null || list.isEmpty() || list.stream().anyMatch(x -> x == null || !valid.contains(x)) || new HashSet<>(list).size() != list.size()) {
            throw ApiException.badRequest("CHOICE_INVALID", "请至少选一项");
        }
        return String.join(",", list);
    }

    private static List<String> split(String csv) {
        return csv == null || csv.isBlank() ? List.of() : List.of(csv.split(","));
    }
}
