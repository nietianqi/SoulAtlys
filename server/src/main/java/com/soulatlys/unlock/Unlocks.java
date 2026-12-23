package com.soulatlys.unlock;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.growth.Membership;
import com.soulatlys.quiz.QuizService;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 付费或看广告解锁。有会员时不用解锁；没有会员时，每一处都可以单次付费，也可以看一段广告。
 * 广告的时间由服务端算：领取时离开始不足规定秒数就不给，同时只认最近开始的那一段，每天有上限。
 * 谷歌广告是否真的播完由网页回报，伪造的话最多多看几次内容，不涉及钱，也受每天上限限制。
 */
@Service
public class Unlocks {

    static final Duration PAID_FOR = Duration.ofDays(30);
    static final Duration AD_FOR = Duration.ofHours(24);
    /** 开始看之后这么久还没领取就作废 */
    static final Duration AD_OPEN = Duration.ofMinutes(30);
    /** 谷歌广告的长短由谷歌决定，这里只挡住根本没播的情况 */
    static final int GOOGLE_SECONDS = 5;
    public static final String SPREAD_USAGE = "TAROT_THREE";

    /** OPEN 现在就能用；LOCKED 要先解锁；DONE 今天已经抽过；NOT_READY 还没做过这套测评；CLOSED 内容没开放 */
    public enum State { OPEN, LOCKED, DONE, NOT_READY, CLOSED }

    /** uses 为 0 表示不计次数，days 为 0 表示长期有效 */
    public record Pay(int amount, int uses, int days) {}

    /** seconds 是要看的秒数，谷歌广告时只是大约；left 是今天还能看几次 */
    public record Ad(String provider, int seconds, int uses, int hours, int left) {}

    /** pay、ad 为 null 表示这种方式现在不能用。membership 表示可以改为开通会员 */
    public record Offer(Item item, String target, State state, String via, int left, String until, Pay pay, Ad ad, boolean membership) {}

    /** 开始看一段广告。provider 是 HOUSE、ADSENSE 或 GOOGLE（Ad Manager）；unit 只有谷歌广告有 */
    public record Ticket(String id, String provider, String unit, int seconds) {}

    /** 深度报告的查看权。until 为 null 表示长期有效 */
    public record Access(String via, String until) {}

    record Grant(long id, String target, String via, int uses, int used, LocalDateTime expiresAt) {}

    private record View(long id, Item item, String target, String provider, int seconds, LocalDateTime startedAt, LocalDateTime doneAt) {}

    final JdbcClient db;
    private final Times times;
    private final AppProperties app;
    private final UnlockSettings settings;
    private final Membership membership;
    private final QuizService quizzes;
    private final Sales sales;

    public Unlocks(JdbcClient db, Times times, AppProperties app, UnlockSettings settings, Membership membership, QuizService quizzes, Sales sales) {
        this.db = db;
        this.times = times;
        this.app = app;
        this.settings = settings;
        this.membership = membership;
        this.quizzes = quizzes;
        this.sales = sales;
    }

    boolean enabled() {
        return app.stage() >= 4;
    }

    void requireOpen() {
        if (!enabled()) throw ApiException.notFound("FEATURE_CLOSED", "暂未开放");
    }

    static String key(Item item, String target) {
        String t = target == null ? "" : target;
        if (item == null || (item == Item.REPORT ? !t.matches("[a-z0-9-]{1,40}") : !t.isEmpty())) {
            throw ApiException.badRequest("UNLOCK_INVALID", "解锁内容不正确");
        }
        return t;
    }

    // ---------- 能不能用、怎么解锁 ----------

    @Transactional(readOnly = true)
    public Offer offer(Viewer viewer, Item item, String wanted) {
        requireOpen();
        String target = key(item, wanted);
        Long u = viewer.loggedIn() ? viewer.userId() : null;
        // 已经付过费的报告，测评暂停开放后也还能看
        boolean bought = u != null && item == Item.REPORT && grants(u, item, List.of(target)).stream().anyMatch(g -> g.expiresAt() == null);
        if (!bought && !available(item, target)) return new Offer(item, target, State.CLOSED, null, 0, null, null, null, false);
        if (u == null) return new Offer(item, target, State.LOCKED, null, 0, null, pay(item), ad(item, null), membership.onSale());
        return offer(u, item, target);
    }

    private Offer offer(long u, Item item, String target) {
        var access = membership.access(u);
        if (item == Item.SPREAD && drawnToday(u)) return plain(item, target, State.DONE, null, 0, null);
        if (item == Item.REPORT) {
            if (!quizzes.answered(u, target)) return plain(item, target, State.NOT_READY, null, 0, null);
            if (access != null) return plain(item, target, State.OPEN, "MEMBER", 0, access.endsAt());
            var g = grants(u, item, List.of(target)).stream().findFirst().orElse(null);
            if (g == null) return locked(u, item, target);
            // 看广告只能看一天，期间也可以改为付费长期看
            return g.expiresAt() == null ? plain(item, target, State.OPEN, g.via(), 0, null)
                    : new Offer(item, target, State.OPEN, g.via(), 0, Times.iso(g.expiresAt()), pay(item), null, membership.onSale());
        }
        if (access != null && (item == Item.SPREAD || membership.remaining(u, access) > 0)) {
            return plain(item, target, State.OPEN, "MEMBER", item == Item.SPREAD ? 1 : membership.remaining(u, access), access.endsAt());
        }
        var mine = grants(u, item, List.of(target)).stream().filter(g -> left(item, g) > 0).toList();
        if (mine.isEmpty()) return locked(u, item, target);
        return plain(item, target, State.OPEN, mine.getFirst().via(), mine.stream().mapToInt(g -> left(item, g)).sum(), mine.getFirst().expiresAt());
    }

    private Offer locked(long u, Item item, String target) {
        // 会员只有 AI 次数会用完，这时不再推荐开通会员
        return new Offer(item, target, State.LOCKED, null, 0, null, pay(item), ad(item, u), membership.onSale() && membership.access(u) == null);
    }

    private static Offer plain(Item item, String target, State state, String via, int left, LocalDateTime until) {
        return new Offer(item, target, state, via, left, Times.iso(until), null, null, false);
    }

    private boolean available(Item item, String target) {
        return switch (item) {
            case SPREAD -> true;
            case READING -> membership.aiReady();
            case REPORT -> quizzes.open(target);
        };
    }

    private Pay pay(Item item) {
        int price = settings.priceOf(item);
        return price == 0 || !sales.open(item) ? null : new Pay(price, item.uses, item == Item.REPORT ? 0 : (int) PAID_FOR.toDays());
    }

    private Ad ad(Item item, Long u) {
        int seconds = settings.secondsOf(item);
        if (seconds == 0 || settings.adsPerDay() <= 0) return null;
        return new Ad(settings.provider(), seconds, item.adUses, (int) AD_FOR.toHours(),
                u == null ? settings.adsPerDay() : Math.max(0, settings.adsPerDay() - watched(u, times.today())));
    }

    private int watched(long u, LocalDate day) {
        return db.sql("select count(*) from ad_view where user_id = :u and done_at >= :from and done_at < :to")
                .param("u", u).param("from", Times.tokyoStartUtc(day)).param("to", Times.tokyoStartUtc(day.plusDays(1)))
                .query(Integer.class).single();
    }

    private boolean drawnToday(long u) {
        return db.sql("select count(*) from daily_usage where subject_key = :k and kind = :kind and tokyo_date = :d and used > 0")
                .param("k", "u:" + u).param("kind", SPREAD_USAGE).param("d", times.today()).query(Integer.class).single() > 0;
    }

    /** 还有效的解锁。长期有效的在前，其余先到期的在前 */
    private List<Grant> grants(long u, Item item, List<String> targets) {
        return db.sql("""
                        select id, target, via, uses, used, expires_at from unlock_grant
                        where user_id = :u and item = :i and target in (:t) and revoked = false and (expires_at is null or expires_at > :now)
                        order by case when expires_at is null then 0 else 1 end, expires_at, id""")
                .param("u", u).param("i", item.name()).param("t", targets).param("now", times.nowUtc()).query(Grant.class).list();
    }

    /** AI 次数按成功的回复算，所以从用量表里数，失败的不扣 */
    private int left(Item item, Grant g) {
        return Math.max(0, g.uses() - (item == Item.READING ? membership.spent(g.id()) : g.used()));
    }

    // ---------- 使用 ----------

    /** 用掉一次，返回用的是哪一份；没有可用的返回 null。要在调用方的事务里，并且已经锁住用户 */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public Long take(long u, Item item) {
        if (!enabled()) return null;
        for (var g : grants(u, item, List.of(""))) {
            if (left(item, g) <= 0) continue;
            if (item == Item.READING) return g.id();
            if (db.sql("update unlock_grant set used = used + 1 where id = :id and used < uses").param("id", g.id()).update() == 1) return g.id();
        }
        return null;
    }

    /** 不计会员在内，单次解锁还剩几次 */
    @Transactional(readOnly = true)
    public int credits(long u, Item item) {
        return enabled() ? grants(u, item, List.of("")).stream().mapToInt(g -> left(item, g)).sum() : 0;
    }

    /** 能不能看这一次测评的深度报告。会员期间看过的，到期后还能看这一次的 */
    @Transactional
    public Access report(long u, String slug, long attempt) {
        requireOpen();
        membership.lock(u);
        String once = "#" + attempt;
        var g = grants(u, Item.REPORT, List.of(slug, once)).stream().findFirst().orElse(null);
        if (g == null) {
            if (membership.access(u) == null) throw locked();
            grant(u, Item.REPORT, once, "MEMBER", 0, null, null, null);
            return new Access("MEMBER", null);
        }
        // 付费的记下已经打开过，之后不能再按“没用过”退款
        if ("PAID".equals(g.via()) && g.used() == 0) db.sql("update unlock_grant set used = 1 where id = :id").param("id", g.id()).update();
        return new Access(g.via(), Times.iso(g.expiresAt()));
    }

    public static ApiException locked() {
        return new ApiException(HttpStatus.FORBIDDEN, "UNLOCK_REQUIRED", "请先付费或看一段广告解锁");
    }

    void grant(long u, Item item, String target, String via, int uses, LocalDateTime until, Long order, Long ad) {
        db.sql("""
                        insert into unlock_grant (user_id, item, target, via, uses, used, order_id, ad_id, revoked, created_at, expires_at)
                        values (:u, :i, :t, :v, :n, 0, :o, :a, false, :now, :until)""")
                .param("u", u).param("i", item.name()).param("t", target).param("v", via).param("n", uses)
                .param("o", order).param("a", ad).param("now", times.nowUtc()).param("until", until).update();
    }

    // ---------- 看广告 ----------

    @Transactional
    public Ticket start(Viewer viewer, Item item, String wanted) {
        requireOpen();
        long u = viewer.requireUser();
        String target = key(item, wanted);
        membership.lock(u);
        var o = offer(viewer, item, target);
        if (o.state() != State.LOCKED) throw ApiException.conflict("UNLOCK_NOT_NEEDED", "现在不用解锁，请刷新页面");
        if (o.ad() == null) throw ApiException.notFound("AD_CLOSED", "暂时没有广告可看");
        if (o.ad().left() <= 0) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AD_LIMIT", "今天看广告的次数已用完");
        String id = UUID.randomUUID().toString();
        db.sql("""
                        insert into ad_view (ticket, user_id, item, target, provider, seconds, started_at)
                        values (:k, :u, :i, :t, :p, :s, :now)""")
                .param("k", id).param("u", u).param("i", item.name()).param("t", target).param("p", o.ad().provider())
                .param("s", settings.google() ? GOOGLE_SECONDS : o.ad().seconds()).param("now", times.nowUtc()).update();
        return new Ticket(id, o.ad().provider(), settings.google() ? settings.adUnit() : null, o.ad().seconds());
    }

    /** 看完后领取。重复领取结果相同。house 表示谷歌没有合适的广告，改放了站内广告 */
    @Transactional
    public Offer finish(Viewer viewer, String ticket, boolean house) {
        requireOpen();
        long u = viewer.requireUser();
        membership.lock(u);
        var v = db.sql("select id, item, target, provider, seconds, started_at, done_at from ad_view where ticket = :k and user_id = :u")
                .param("k", ticket).param("u", u).query(View.class).optional()
                .orElseThrow(() -> ApiException.notFound("AD_NOT_FOUND", "找不到这次广告，请重新开始"));
        if (v.doneAt() != null) return offer(u, v.item(), v.target());
        // 同时开几段再一起领不算
        long latest = db.sql("select max(id) from ad_view where user_id = :u").param("u", u).query(Long.class).single();
        if (latest != v.id()) throw ApiException.conflict("AD_REPLACED", "已经开始了另一段广告，请重新观看");
        var now = times.nowUtc();
        int need = house ? Math.max(v.seconds(), settings.secondsOf(v.item())) : v.seconds();
        if (now.isBefore(v.startedAt().plusSeconds(need))) throw ApiException.conflict("AD_TOO_SOON", "广告还没看完");
        if (now.isAfter(v.startedAt().plus(AD_OPEN))) throw ApiException.conflict("AD_EXPIRED", "时间过去太久，请重新观看");
        db.sql("update ad_view set done_at = :now, provider = :p where id = :id")
                .param("now", now).param("p", house ? "HOUSE" : v.provider()).param("id", v.id()).update();
        grant(u, v.item(), v.target(), "AD", v.item().adUses, now.plus(AD_FOR), null, v.id());
        return offer(u, v.item(), v.target());
    }
}
