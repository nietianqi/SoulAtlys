package com.soulatlys.pair;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.DuoText;
import com.soulatlys.content.Content.PairContent;
import com.soulatlys.content.Content.PairPart;
import com.soulatlys.content.Content.PairQuestion;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.notify.NotificationService;
import com.soulatlys.quiz.QuizReviews;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 双人关系测评：发起的人先答，把链接发给对方；对方自己答；两个人都同意后才有共同报告。
 * 对方只看得到每一项大致偏哪边，看不到选了哪个答案。谁都可以随时收回同意，收回后两边都看不到报告，
 * 也不告诉另一方是“收回了”还是“还没同意”。
 */
@Service
public class PairService {

    public enum Relation { PARTNER, SPOUSE, FRIEND, FAMILY }

    /** INVITED 等对方作答，EXPIRED 链接过期了，MINE 等我同意，THEIRS 等对方同意，READY 可以看报告 */
    public enum State { INVITED, EXPIRED, MINE, THEIRS, READY }

    public enum Level { HIGH, MID, LOW }

    /** 旧版本的答案不和新的混着算 */
    static final int VERSION = QuizReviews.PAIR_VERSION;
    static final int MAX_NAME = 20;
    /** 一个人最多同时留这么多份自己发起的 */
    static final int MAX_OWN = 20;
    static final Duration INVITE_TTL = Duration.ofDays(14);

    /** 自己在一项上偏哪边 */
    public record Side(String key, String name, Level level, String label) {}

    /** 共同报告的一项。result 是 HIGH、LOW、DIFF、MIX */
    public record Part(String key, String name, String mine, String theirs, String result, String text, String action) {}

    /** 感受到在意的方式。give 是让对方感受到在意的一件小事，take 是对方可以为你做的 */
    public record Care(String name, String mine, String theirs, boolean same, String text, String give, String take) {}

    public record Report(List<Part> parts, Care care) {}

    /** code 只给发起的人，对方答完后没有。mine 是自己的结果，一直看得到；report 要两个人都同意 */
    public record Pair(long id, boolean owner, Relation relation, State state, String myName, String theirName, String code, String expiresAt,
                       boolean agreed, List<Side> mine, String care, Report report) {}

    public record Brief(long id, boolean owner, Relation relation, State state, String theirName, String createdAt) {}

    /** 我同意让对方看的一份，给隐私中心用 */
    public record Agreed(long id, Relation relation, String theirName, String createdAt) {}

    /** 打开邀请链接看到的 */
    public record Invite(Relation relation, String name, boolean own) {}

    private record Row(long id, String code, String relation, int version, long ownerId, String ownerName, String ownerAnswers, boolean ownerAgree,
                       Long guestId, String guestName, String guestAnswers, boolean guestAgree, LocalDateTime createdAt, LocalDateTime expiresAt) {
        boolean owned(long u) {
            return ownerId == u;
        }
    }

    private static final String FIELDS = """
            select id, code, relation, version, owner_id, owner_name, owner_answers, owner_agree, guest_id, guest_name, guest_answers, guest_agree,
                   created_at, expires_at from pair_test\s""";

    private final JdbcClient db;
    private final Times times;
    private final ContentService content;
    private final Membership membership;
    private final NotificationService notifications;
    private final QuizReviews reviews;
    private final SecureRandom random = new SecureRandom();

    public PairService(JdbcClient db, Times times, ContentService content, Membership membership, NotificationService notifications,
                       QuizReviews reviews) {
        this.db = db;
        this.times = times;
        this.content = content;
        this.membership = membership;
        this.notifications = notifications;
        this.reviews = reviews;
    }

    // ---------- 作答和邀请 ----------

    @Transactional
    public Pair create(Viewer viewer, Relation relation, String name, List<Integer> answers, Lang lang) {
        long u = viewer.requireUser();
        reviews.requirePair(lang);
        membership.lock(u);
        if (relation == null) throw ApiException.badRequest("RELATION_REQUIRED", "请选择你们的关系");
        String said = checked(answers);
        String own = name(name);
        if (db.sql("select count(*) from pair_test where owner_id = :u").param("u", u).query(Long.class).single() >= MAX_OWN) {
            throw ApiException.conflict("PAIR_TOO_MANY", "发起的双人测评太多了，请先删除不用的");
        }
        String code = code();
        var now = times.nowUtc();
        db.sql("""
                        insert into pair_test (code, relation, version, owner_id, owner_name, owner_answers, created_at, expires_at)
                        values (:c, :r, :v, :u, :n, :a, :now, :end)""")
                .param("c", code).param("r", relation.name()).param("v", VERSION).param("u", u).param("n", own).param("a", said)
                .param("now", now).param("end", now.plus(INVITE_TTL)).update();
        return pair(db.sql(FIELDS + "where code = :c").param("c", code).query(Row.class).single(), u, lang);
    }

    /** 换一个新链接，旧的马上失效 */
    @Transactional
    public Pair renew(Viewer viewer, long id, Lang lang) {
        long u = viewer.requireUser();
        var r = locked(u, id);
        if (!r.owned(u) || r.guestId() != null) throw ApiException.conflict("PAIR_ANSWERED", "对方已经答完，不需要新链接");
        db.sql("update pair_test set code = :c, expires_at = :end where id = :id")
                .param("c", code()).param("end", times.nowUtc().plus(INVITE_TTL)).param("id", id).update();
        return get(viewer, id, lang);
    }

    @Transactional(readOnly = true)
    public Invite invite(Viewer viewer, String code, Lang lang) {
        reviews.requirePair(lang);
        var r = invited(code, false);
        return new Invite(Relation.valueOf(r.relation()), r.ownerName(), viewer.loggedIn() && r.owned(viewer.userId()));
    }

    /** 对方作答。答完链接作废，别人再打开看不到任何内容 */
    @Transactional
    public Pair join(Viewer viewer, String code, String name, List<Integer> answers, boolean agree, Lang lang) {
        long u = viewer.requireUser();
        reviews.requirePair(lang);
        membership.lock(u);
        String said = checked(answers);
        String own = name(name);
        var r = invited(code, true);
        if (r.owned(u)) throw ApiException.conflict("PAIR_OWN", "这是你自己发出的邀请");
        db.sql("""
                        update pair_test set code = null, guest_id = :u, guest_name = :n, guest_answers = :a, guest_agree = :g, joined_at = :now
                        where id = :id""")
                .param("u", u).param("n", own).param("a", said).param("g", agree).param("now", times.nowUtc()).param("id", r.id()).update();
        notifications.send(r.ownerId(), "PAIR_ANSWERED", Map.of(), "/pair/" + r.id(), false);
        return get(viewer, r.id(), lang);
    }

    // ---------- 查看和同意 ----------

    @Transactional(readOnly = true)
    public List<Brief> list(Viewer viewer) {
        long u = viewer.requireUser();
        return db.sql(FIELDS + "where owner_id = :u or guest_id = :u order by id desc limit 100").param("u", u).query(Row.class).list().stream()
                .map(r -> new Brief(r.id(), r.owned(u), Relation.valueOf(r.relation()), state(r, u), r.owned(u) ? r.guestName() : r.ownerName(),
                        Times.iso(r.createdAt())))
                .toList();
    }

    /** 本人现在同意给对方看的。测评下线了也照样列，撤回不受影响 */
    @Transactional(readOnly = true)
    public List<Agreed> agreed(Viewer viewer) {
        long u = viewer.requireUser();
        return db.sql(FIELDS + "where (owner_id = :u and owner_agree = true) or (guest_id = :u and guest_agree = true) order by id desc").param("u", u)
                .query(Row.class).list().stream()
                .map(r -> new Agreed(r.id(), Relation.valueOf(r.relation()), r.owned(u) ? r.guestName() : r.ownerName(), Times.iso(r.createdAt()))).toList();
    }

    @Transactional(readOnly = true)
    public Pair get(Viewer viewer, long id, Lang lang) {
        long u = viewer.requireUser();
        return pair(row(u, id, ""), u, lang);
    }

    /** 同意或收回。收回不通知对方 */
    @Transactional
    public Pair consent(Viewer viewer, long id, boolean agree, Lang lang) {
        long u = viewer.requireUser();
        var r = locked(u, id);
        if (r.guestId() == null) throw ApiException.conflict("PAIR_WAITING", "对方还没有答完");
        boolean mine = r.owned(u) ? r.ownerAgree() : r.guestAgree();
        boolean theirs = r.owned(u) ? r.guestAgree() : r.ownerAgree();
        if (mine != agree) {
            db.sql("update pair_test set " + (r.owned(u) ? "owner_agree" : "guest_agree") + " = :g where id = :id").param("g", agree).param("id", id).update();
            long other = r.owned(u) ? r.guestId() : r.ownerId();
            // 反复同意、收回只提醒一次，不拿来催人
            if (agree && theirs && !told(other, id)) notifications.send(other, "PAIR_READY", Map.of(), "/pair/" + id, false);
        }
        return get(viewer, id, lang);
    }

    /** 发起的人删除时整份都删；对方退出时只清掉对方的部分，要不要重新邀请由发起的人决定 */
    @Transactional
    public void delete(Viewer viewer, long id) {
        long u = viewer.requireUser();
        var r = locked(u, id);
        if (r.owned(u)) db.sql("delete from pair_test where id = :id").param("id", id).update();
        else db.sql(LEAVE + "where id = :id").param("now", times.nowUtc()).param("id", id).update();
    }

    /** 清空个人数据和注销账号时用，返回涉及的份数 */
    @Transactional
    public int forget(long userId) {
        return db.sql("delete from pair_test where owner_id = :u").param("u", userId).update()
                + db.sql(LEAVE + "where guest_id = :u").param("now", times.nowUtc()).param("u", userId).update();
    }

    // ---------- 内部 ----------

    /** 对方的部分全部清掉，回到“链接已过期”，发起的人可以换新链接 */
    private static final String LEAVE = """
            update pair_test set guest_id = null, guest_name = null, guest_answers = null, guest_agree = false, joined_at = null,
                   owner_agree = false, expires_at = :now\s""";

    private boolean told(long userId, long id) {
        return db.sql("select count(*) from notification where user_id = :u and kind = 'PAIR_READY' and link = :l")
                .param("u", userId).param("l", "/pair/" + id).query(Long.class).single() > 0;
    }

    private Row row(long u, long id, String lock) {
        return db.sql(FIELDS + "where id = :id and (owner_id = :u or guest_id = :u)" + lock).param("id", id).param("u", u).query(Row.class).optional()
                .orElseThrow(() -> ApiException.notFound("PAIR_NOT_FOUND", "没有找到这份双人测评"));
    }

    private Row locked(long u, long id) {
        return row(u, id, " for update");
    }

    /** 用过、过期、换掉和编错的链接都是同一句话 */
    private Row invited(String code, boolean lock) {
        return db.sql(FIELDS + "where code = :c and guest_id is null and expires_at > :now" + (lock ? " for update" : ""))
                .param("c", code == null ? "" : code).param("now", times.nowUtc()).query(Row.class).optional()
                .orElseThrow(() -> ApiException.notFound("PAIR_INVITE_INVALID", "邀请链接已经失效"));
    }

    private State state(Row r, long u) {
        if (r.guestId() == null) return r.code() != null && r.expiresAt().isAfter(times.nowUtc()) ? State.INVITED : State.EXPIRED;
        if (r.ownerAgree() && r.guestAgree()) return State.READY;
        return (r.owned(u) ? r.ownerAgree() : r.guestAgree()) ? State.THEIRS : State.MINE;
    }

    private Pair pair(Row r, long u, Lang lang) {
        boolean own = r.owned(u);
        var c = content.pair(lang);
        var state = state(r, u);
        var mine = numbers(own ? r.ownerAnswers() : r.guestAnswers());
        var sides = new ArrayList<Side>();
        for (int i = 0; i < c.parts().size(); i++) {
            var part = c.parts().get(i);
            var level = level(mine, i);
            sides.add(new Side(part.key(), part.name(), level, label(part, level)));
        }
        Report report = null;
        if (state == State.READY) report = report(c, mine, numbers(own ? r.guestAnswers() : r.ownerAnswers()));
        return new Pair(r.id(), own, Relation.valueOf(r.relation()), state, own ? r.ownerName() : r.guestName(), own ? r.guestName() : r.ownerName(),
                own && state == State.INVITED ? r.code() : null, own && state == State.INVITED ? Times.iso(r.expiresAt()) : null,
                own ? r.ownerAgree() : r.guestAgree(), List.copyOf(sides), c.care().kinds().get(care(mine)).label(), report);
    }

    private static Report report(PairContent c, List<Integer> mine, List<Integer> theirs) {
        var parts = new ArrayList<Part>();
        for (int i = 0; i < c.parts().size(); i++) {
            var part = c.parts().get(i);
            var a = level(mine, i);
            var b = level(theirs, i);
            String result = result(a, b);
            DuoText text = part.texts().get(result);
            parts.add(new Part(part.key(), part.name(), label(part, a), label(part, b), result, text.text(), text.action()));
        }
        String a = care(mine), b = care(theirs);
        var kinds = c.care().kinds();
        return new Report(List.copyOf(parts), new Care(c.care().name(), kinds.get(a).label(), kinds.get(b).label(), a.equals(b),
                c.care().texts().get(a.equals(b) ? "SAME" : "DIFF").text(), kinds.get(b).action(), kinds.get(a).action()));
    }

    /** 每一种答法各算成什么，接成一串。复核时记下它的指纹，计分方式一改就要重新复核 */
    public static String rules() {
        var all = new StringBuilder();
        for (int a = 0; a < 4; a++) {
            for (int b = 0; b < 4; b++) {
                for (int c = 0; c < 4; c++) {
                    var picks = List.of(a, b, c);
                    all.append(care(picks)).append(a < 3 && b < 3 && c < 3 ? level(picks, 0) : "").append(',');
                }
            }
        }
        for (Level a : Level.values()) for (Level b : Level.values()) all.append(result(a, b)).append(',');
        return all.toString();
    }

    /** 一高一低才说“不一样”；差一档不算差别 */
    static String result(Level a, Level b) {
        if (a == b && a != Level.MID) return a.name();
        return a != Level.MID && b != Level.MID ? "DIFF" : "MIX";
    }

    /** 每项三题，第一个选项 2 分、第二个 1 分、第三个 0 分。3 分正好在中间；同一档对应好几种答法，推不出选了什么 */
    static Level level(List<Integer> answers, int part) {
        int score = 0;
        for (int q = 0; q < 3; q++) score += 2 - answers.get(part * 3 + q);
        return score > 3 ? Level.HIGH : score < 3 ? Level.LOW : Level.MID;
    }

    /** 最后三题里选得最多的一种；三题各不相同时看第一题 */
    static String care(List<Integer> answers) {
        var last = answers.subList(answers.size() - 3, answers.size());
        int pick = last.get(1).equals(last.get(2)) ? last.get(1) : last.get(0);
        return ContentService.CARE_KINDS.get(pick);
    }

    private static String label(PairPart p, Level level) {
        return switch (level) {
            case HIGH -> p.high();
            case MID -> p.mid();
            case LOW -> p.low();
        };
    }

    public boolean open(Lang lang) {
        return reviews.pairOpen(lang);
    }

    /** 这种语言有没有仍然有效的真人复核 */
    public boolean reviewed(Lang lang) {
        return reviews.pairReviewed(lang);
    }

    public List<PairQuestion> questions(Lang lang) {
        reviews.requirePair(lang);
        var c = content.pair(lang);
        var all = new ArrayList<PairQuestion>();
        c.parts().forEach(p -> all.addAll(p.questions()));
        all.addAll(c.care().questions());
        return List.copyOf(all);
    }

    private String checked(List<Integer> answers) {
        var all = questions(Lang.DEFAULT);
        if (answers == null || answers.size() != all.size()) throw ApiException.badRequest("ANSWERS_INVALID", "请答完全部题目");
        for (int i = 0; i < all.size(); i++) {
            Integer a = answers.get(i);
            if (a == null || a < 0 || a >= all.get(i).options().size()) throw ApiException.badRequest("ANSWERS_INVALID", "请答完全部题目");
        }
        return answers.stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    private static List<Integer> numbers(String csv) {
        return Arrays.stream(csv.split(",")).map(Integer::valueOf).toList();
    }

    /** 给对方看的称呼。去掉控制字符和多余的空白 */
    private static String name(String raw) {
        String s = raw == null ? "" : raw.replaceAll("[\\p{Cntrl}\\p{Cf}\\s]+", " ").strip();
        if (s.isEmpty()) throw ApiException.badRequest("NAME_REQUIRED", "请写一个对方认得出的称呼");
        if (s.length() > MAX_NAME) throw ApiException.badRequest("NAME_TOO_LONG", "称呼最多 " + MAX_NAME + " 个字");
        return s;
    }

    private String code() {
        byte[] raw = new byte[24];
        random.nextBytes(raw);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }
}
