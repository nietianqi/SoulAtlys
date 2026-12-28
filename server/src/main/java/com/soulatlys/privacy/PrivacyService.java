package com.soulatlys.privacy;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.AuthService;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Codes;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Json;
import com.soulatlys.common.Times;
import com.soulatlys.community.PostRules;
import com.soulatlys.pair.PairService;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 隐私中心（PRD F13）：个人数据一览、清空某类数据、重新验证身份、个人导出、注销和凭工单查询。
 * 导出不夹带其他人的资料、内部审核信息或会谈原文；注销立即撤销登录和导出链接，下架公开内容，
 * 删除私人数据，账务凭证和举报记录按规则隔离保留。
 */
@Service
public class PrivacyService {

    private static final Logger log = LoggerFactory.getLogger(PrivacyService.class);

    /** 导出可以选的类别；账户资料总会附上 */
    public static final List<String> SCOPES = List.of("RECORDS", "MOODS", "QUIZZES", "COMMUNITY", "BOOKINGS", "NOTIFICATIONS");
    /** 可以一键清空的类别。帖子和评论在社区里逐条删除，预约和付款属于账务凭证，不在这里清空 */
    public static final Set<String> CLEARABLE = Set.of("RECORDS", "MOODS", "QUIZZES", "NOTIFICATIONS");
    static final Duration REAUTH_TTL = Duration.ofMinutes(10);
    static final Duration EXPORT_TTL = Duration.ofHours(24);
    /** 注销前要先处理的预约状态：确认中的付款、还没结束的会谈、缺席核实中 */
    private static final List<String> OPEN_BOOKING = List.of("CONFIRMING", "BOOKED", "IN_PROGRESS", "NO_SHOW_REVIEW");

    /** version 是撤回时要带上的，免得撤回的不是看到的这一句 */
    public record Share(String bookingCode, String kind, String startsAt, String text, long version) {}

    public record ExportDto(String code, List<String> scopes, String from, String to, String createdAt, String expiresAt) {}

    public record Summary(Map<String, Long> counts, boolean birthday, List<Share> shares, List<ExportDto> exports) {}

    public record Reauth(String token, String expiresAt) {}

    public record OpenItem(String type, String code, String status, String at) {}

    public record ClosurePreview(List<OpenItem> openItems, List<String> retained, boolean blocked) {}

    public record Closed(String ticket, String status) {}

    public record TicketStatus(String ticket, String status, String createdAt, String doneAt) {}

    public record ExportFile(String filename, byte[] body) {}

    public record ClosureRow(String ticket, String status, String openItems, LocalDateTime createdAt, LocalDateTime doneAt) {}

    private record ExportRow(String code, String scopes, LocalDate dateFrom, LocalDate dateTo, LocalDateTime createdAt, LocalDateTime expiresAt) {}

    private record ShareRow(String code, String kind, LocalDateTime startsAt, String shareText, long shareVersion) {}

    private record OpenRow(String code, String status, LocalDateTime startsAt) {}

    private final AppUserRepository users;
    private final AuthService auth;
    private final JdbcClient db;
    private final Times times;
    private final PairService pairs;
    private final SecureRandom random = new SecureRandom();

    public PrivacyService(AppUserRepository users, AuthService auth, JdbcClient db, Times times, PairService pairs) {
        this.users = users;
        this.auth = auth;
        this.db = db;
        this.times = times;
        this.pairs = pairs;
    }

    // ---------- 一览 ----------

    @Transactional(readOnly = true)
    public Summary summary(long userId) {
        var user = active(userId);
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("RECORDS", count("select count(*) from journal_entry where user_id = :u", userId)
                + count("select count(*) from tarot_saved where user_id = :u", userId)
                + count("select count(*) from matter where user_id = :u", userId)
                + count("select count(*) from spread_draw where user_id = :u", userId));
        counts.put("MOODS", count("select count(*) from mood_day where user_id = :u", userId)
                + count("select count(*) from practice_log where user_id = :u", userId));
        counts.put("QUIZZES", count("select count(*) from quiz_attempt where user_id = :u", userId)
                + count("select count(*) from growth_plan where user_id = :u", userId)
                + count("select count(*) from pair_test where owner_id = :u or guest_id = :u", userId));
        counts.put("NOTIFICATIONS", count("select count(*) from notification where user_id = :u", userId));
        counts.put("POSTS", count("select count(*) from post where author_id = :u and status <> 'DELETED'", userId));
        counts.put("COMMENTS", count("select count(*) from post_comment where author_id = :u and status in ('VISIBLE', 'PENDING')", userId));
        counts.put("BOOKINGS", count("select count(*) from booking where user_id = :u and status not in ('LOCKED', 'LOCK_EXPIRED')", userId));
        // 授权：留给服务者的一句话只对这一次预约有效，会谈结束或撤回后失效（PRD F03“分享与撤回”）
        var shares = db.sql("""
                        select code, kind, starts_at, share_text, share_version from booking
                        where user_id = :u and share_text is not null and share_revoked = false and ends_at > :now
                          and status in ('CONFIRMING', 'BOOKED', 'IN_PROGRESS') order by starts_at""")
                .param("u", userId).param("now", times.nowUtc()).query(ShareRow.class).list().stream()
                .map(r -> new Share(r.code(), r.kind(), Times.iso(r.startsAt()), r.shareText(), r.shareVersion()))
                .toList();
        return new Summary(counts, user.getBirthDate() != null, shares, exports(userId));
    }

    /** 清空一类私人数据，返回删除的条数。记录的行动随数据库外键一起删除 */
    @Transactional
    public long clear(long userId, String category) {
        active(userId);
        String sql = switch (category) {
            case "RECORDS" -> "delete from journal_entry where user_id = :u";
            case "MOODS" -> "delete from mood_day where user_id = :u";
            case "QUIZZES" -> "delete from quiz_attempt where user_id = :u";
            case "NOTIFICATIONS" -> "delete from notification where user_id = :u";
            default -> throw ApiException.badRequest("CATEGORY_INVALID", "这类数据不能在这里清空");
        };
        long deleted = db.sql(sql).param("u", userId).update();
        if ("MOODS".equals(category)) deleted += db.sql("delete from practice_log where user_id = :u").param("u", userId).update();
        if ("QUIZZES".equals(category)) {
            deleted += db.sql("delete from growth_plan where user_id = :u").param("u", userId).update();
            deleted += pairs.forget(userId);
            db.sql("delete from portrait_note where user_id = :u").param("u", userId).update();
        }
        if ("RECORDS".equals(category)) {
            deleted += db.sql("delete from tarot_saved where user_id = :u").param("u", userId).update();
            deleted += db.sql("delete from matter where user_id = :u").param("u", userId).update();
            // spread_use 留着：清空记录不能换来重抽，周期结束后它自己会删
            deleted += db.sql("delete from spread_draw where user_id = :u").param("u", userId).update();
            db.sql("update daily_usage set echo = null where subject_key = :k").param("k", com.soulatlys.auth.Viewer.userKey(userId)).update();
        }
        return deleted;
    }

    // ---------- 重新验证 ----------

    /** 给本人邮箱发验证码；开发环境返回验证码本身 */
    @Transactional
    public String startReauth(long userId) {
        var user = active(userId);
        var lang = com.soulatlys.content.Lang.fromTag(user.getLocale()).orElse(com.soulatlys.content.Lang.DEFAULT);
        return auth.start(user.getEmail(), lang);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Reauth reauth(long userId, String code) {
        var user = active(userId);
        auth.checkCode(user.getEmail(), code);
        var now = times.nowUtc();
        String token = token();
        db.sql("insert into reauth_token (user_id, token_hash, expires_at, used, created_at) values (:u, :h, :e, false, :t)")
                .param("u", userId).param("h", Hashes.sha256Hex(token)).param("e", now.plus(REAUTH_TTL)).param("t", now).update();
        return new Reauth(token, Times.iso(now.plus(REAUTH_TTL)));
    }

    /** 核对并作废重新验证的凭证：设置、修改登录密码 */
    @Transactional
    public void consumeReauth(long userId, String token) {
        requireReauth(userId, token, true);
    }

    /** 只核对、不消耗再验证凭据：注销前先确认本人，再处理外部订单 */
    @Transactional(readOnly = true)
    public void verifyReauth(long userId, String token) {
        active(userId);
        requireReauth(userId, token, false);
    }

    /** 核对重新验证的凭证；consume 为 true 时用过即作废（注销） */
    private void requireReauth(long userId, String token, boolean consume) {
        if (token == null || token.isBlank()) throw reauthRequired();
        var now = times.nowUtc();
        String hash = Hashes.sha256Hex(token);
        String sql = consume
                ? "update reauth_token set used = true where user_id = :u and token_hash = :h and used = false and expires_at > :now"
                : "select count(*) from reauth_token where user_id = :u and token_hash = :h and used = false and expires_at > :now";
        var spec = db.sql(sql).param("u", userId).param("h", hash).param("now", now);
        long ok = consume ? spec.update() : spec.query(Long.class).single();
        if (ok != 1) throw reauthRequired();
    }

    // ---------- 导出 ----------

    @Transactional
    public ExportDto createExport(long userId, String reauth, List<String> scopes, LocalDate from, LocalDate to) {
        active(userId);
        requireReauth(userId, reauth, false);
        if (scopes == null || scopes.isEmpty() || !SCOPES.containsAll(scopes)) {
            throw ApiException.badRequest("SCOPES_INVALID", "请至少选择一类数据");
        }
        if (from != null && to != null && to.isBefore(from)) throw ApiException.badRequest("RANGE_INVALID", "结束日期不能早于开始日期");
        var now = times.nowUtc();
        String code = token().substring(0, 24);
        List<String> picked = SCOPES.stream().filter(scopes::contains).toList();
        db.sql("""
                        insert into data_export (user_id, code, scopes, date_from, date_to, created_at, expires_at)
                        values (:u, :c, :s, :f, :d, :t, :e)""")
                .param("u", userId).param("c", code).param("s", String.join(",", picked)).param("f", from).param("d", to)
                .param("t", now).param("e", now.plus(EXPORT_TTL)).update();
        return new ExportDto(code, picked, from == null ? null : from.toString(), to == null ? null : to.toString(), Times.iso(now),
                Times.iso(now.plus(EXPORT_TTL)));
    }

    private List<ExportDto> exports(long userId) {
        return db.sql("select code, scopes, date_from, date_to, created_at, expires_at from data_export where user_id = :u and expires_at > :now order by created_at desc")
                .param("u", userId).param("now", times.nowUtc()).query(ExportRow.class).list().stream()
                .map(r -> new ExportDto(r.code(), Arrays.asList(r.scopes().split(",")), r.dateFrom() == null ? null : r.dateFrom().toString(),
                        r.dateTo() == null ? null : r.dateTo().toString(), Times.iso(r.createdAt()), Times.iso(r.expiresAt())))
                .toList();
    }

    /** 下载时再核对归属和有效期；文件按本人当前数据生成 */
    @Transactional(readOnly = true)
    public ExportFile download(long userId, String code) {
        var user = active(userId);
        var row = db.sql("select code, scopes, date_from, date_to, created_at, expires_at from data_export where code = :c and user_id = :u and expires_at > :now")
                .param("c", code).param("u", userId).param("now", times.nowUtc()).query(ExportRow.class).optional()
                .orElseThrow(() -> ApiException.notFound("EXPORT_NOT_FOUND", "导出文件不存在或已过期"));
        var from = row.dateFrom() == null ? LocalDateTime.of(2000, 1, 1, 0, 0) : Times.tokyoStartUtc(row.dateFrom());
        var to = row.dateTo() == null ? times.nowUtc().plusDays(1) : Times.tokyoStartUtc(row.dateTo().plusDays(1));
        Map<String, Object> p = Map.of("u", userId, "from", from, "to", to);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("format", "soulatlys-export/1");
        out.put("generatedAt", Times.iso(times.nowUtc()));
        out.put("range", Map.of("from", row.dateFrom() == null ? "" : row.dateFrom().toString(), "to", row.dateTo() == null ? "" : row.dateTo().toString()));
        Map<String, Object> account = new LinkedHashMap<>();
        account.put("email", user.getEmail());
        account.put("displayName", user.getDisplayName());
        account.put("locale", user.getLocale());
        account.put("createdAt", Times.iso(user.getCreatedAt()));
        account.put("termsAcceptedAt", Times.iso(user.getTermsAcceptedAt()));
        account.put("birthday", user.getBirthDate() == null ? null : user.getBirthDate().toString());
        // 入驻申请只有一份，和账号资料放在一起；审核人是内部信息，不导出
        var application = rows("""
                select kind, name, languages, modes, directions, intro_lang, intro, limits, qualification, issuer, status, reason, submitted_at
                from provider_application where user_id = :u""", Map.of("u", userId));
        if (!application.isEmpty()) account.put("providerApplication", application.getFirst());
        out.put("account", account);

        for (String scope : row.scopes().split(",")) {
            switch (scope) {
                case "RECORDS" -> {
                    out.put("records", rows("""
                            select id, title, topic, fact, feeling, next_step, step_tried, status, source_kind, source_label, remind_at,
                                   created_at, updated_at from journal_entry
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("tarotCalendar", rows("""
                            select s.tokyo_date, s.card_code, d.echo from tarot_saved s
                            left join daily_usage d on d.subject_key = :k and d.kind = 'DAILY_TAROT' and d.tokyo_date = s.tokyo_date
                            where s.user_id = :u and s.tokyo_date >= :fromDate and s.tokyo_date < :toDate order by s.tokyo_date""",
                            Map.of("u", userId, "k", com.soulatlys.auth.Viewer.userKey(userId), "fromDate", Times.tokyoDate(from), "toDate", Times.tokyoDate(to))));
                    out.put("matters", rows("""
                            select id, scene, question, status, ask_on, created_at from matter
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("matterCards", rows("""
                            select c.matter_id, c.draw_no, c.card_code, c.tokyo_date from matter_card c join matter m on m.id = c.matter_id
                            where m.user_id = :u and c.tokyo_date >= :fromDate and c.tokyo_date < :toDate order by c.matter_id, c.draw_no""",
                            Map.of("u", userId, "fromDate", Times.tokyoDate(from), "toDate", Times.tokyoDate(to))));
                    out.put("matterAnswers", rows("""
                            select a.matter_id, a.draw_no, a.outcome, a.note, a.created_at from matter_answer a join matter m on m.id = a.matter_id
                            where m.user_id = :u and a.created_at >= :from and a.created_at < :to order by a.id""", p));
                    out.put("spreads", rows("""
                            select id, spread, start_date, deck, reversals, cards, question, created_at from spread_draw
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    // 这个周期抽过哪些牌阵；没有日期范围可言，都给
                    out.put("spreadPeriods", rows("select spread, until_date from spread_use where user_id = :u order by spread", Map.of("u", userId)));
                    out.put("recordActions", rows("""
                            select entry_id, kind, step, note, created_at from journal_event
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                }
                case "MOODS" -> {
                    out.put("moods", rows("""
                            select mood_date, mood, feeling, note, updated_at from mood_day
                            where user_id = :u and mood_date >= :fromDate and mood_date < :toDate order by mood_date""",
                            Map.of("u", userId, "fromDate", Times.tokyoDate(from), "toDate", Times.tokyoDate(to))));
                    out.put("practices", rows("""
                            select practice, feeling, created_at from practice_log
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                }
                case "QUIZZES" -> {
                    out.put("quizzes", rows("""
                            select quiz_slug, quiz_version, answers, counts, feedback, feedback_reason, study_at, study_lang, created_at from quiz_attempt
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("plans", rows("""
                            select id, quiz_slug, status, start_on, finish_on, remind_hour, remind_mail, retest_on, created_at from growth_plan
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("planDays", rows("""
                            select d.plan_id, d.day_no, d.state, d.feeling, d.note, d.done_on from growth_plan_day d join growth_plan p on p.id = d.plan_id
                            where p.user_id = :u and d.done_on >= :fromDate and d.done_on < :toDate order by d.plan_id, d.day_no""",
                            Map.of("u", userId, "fromDate", Times.tokyoDate(from), "toDate", Times.tokyoDate(to))));
                    out.put("portraitNotes", rows("""
                            select tag, hidden, words, updated_at from portrait_note
                            where user_id = :u and updated_at >= :from and updated_at < :to order by updated_at""", p));
                    // 只放本人的称呼、答案和同意，不放另一个人的
                    out.put("pairTests", rows("""
                            select id, relation, version, owner_name as name, owner_answers as answers, owner_agree as agree, created_at from pair_test
                            where owner_id = :u and created_at >= :from and created_at < :to
                            union all
                            select id, relation, version, guest_name, guest_answers, guest_agree, joined_at from pair_test
                            where guest_id = :u and joined_at >= :from and joined_at < :to""", p));
                }
                case "COMMUNITY" -> {
                    // 只放本人写的内容；审核原因等内部信息不导出
                    out.put("posts", rows("""
                            select id, board, kind, want, topic, lang, title, body, tags, status, care, mail_reply, created_at, published_at from post
                            where author_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("comments", rows("""
                            select post_id, body, follow_up, status, created_at from post_comment
                            where author_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("companion", rows("""
                            select status, langs, topics, intro, available, trained_at, applied_at from companion
                            where user_id = :u and applied_at >= :from and applied_at < :to""", p));
                }
                case "BOOKINGS" -> {
                    // 会谈原文、服务者的内部记录不导出
                    out.put("bookings", rows("""
                            select code, kind, lang, mode, direction, price, minutes, starts_at, ends_at, status, share_text, fit, created_at
                            from booking where user_id = :u and status not in ('LOCKED', 'LOCK_EXPIRED')
                              and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("bookingFollowUps", rows("""
                            select b.code as booking_code, f.ask_on, f.ask_mail, f.outcome, f.answered_at
                            from booking_followup f join booking b on b.id = f.booking_id
                            where f.user_id = :u and coalesce(f.answered_at, b.created_at) >= :from
                               and coalesce(f.answered_at, b.created_at) < :to order by coalesce(f.answered_at, b.created_at)""", p));
                    out.put("payments", rows("""
                            select o.order_no, b.code as booking_code, o.amount, o.currency, o.method, o.status, o.refunded, o.created_at, o.paid_at
                            from payment_order o join booking b on b.id = o.booking_id
                            where o.user_id = :u and o.created_at >= :from and o.created_at < :to order by o.created_at""", p));
                    out.put("refunds", rows("""
                            select r.refund_no, o.order_no, r.amount, r.reason, r.status, r.created_at, r.done_at
                            from refund r join payment_order o on o.id = r.order_id
                            where o.user_id = :u and r.created_at >= :from and r.created_at < :to order by r.created_at""", p));
                    out.put("unlockOrders", rows("""
                            select order_no, item, target, amount, status, paid_amount, refund_state, created_at, paid_at from unlock_order
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("unlocks", rows("""
                            select item, target, via, uses, used, revoked, created_at, expires_at from unlock_grant
                            where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                    out.put("adViews", rows("""
                            select item, target, provider, started_at, done_at from ad_view
                            where user_id = :u and started_at >= :from and started_at < :to order by started_at""", p));
                }
                case "NOTIFICATIONS" -> out.put("notifications", rows("""
                        select kind, params, link, created_at, read_at from notification
                        where user_id = :u and created_at >= :from and created_at < :to order by created_at""", p));
                default -> {}
            }
        }
        String name = "soulatlys-export-" + Times.tokyoDate(times.nowUtc()) + ".json";
        return new ExportFile(name, Json.write(out).getBytes(StandardCharsets.UTF_8));
    }

    // ---------- 注销 ----------

    /** 注销前展示：还没处理完的预约和退款，以及会保留的项目 */
    @Transactional(readOnly = true)
    public ClosurePreview preview(long userId) {
        active(userId);
        List<String> retained = new ArrayList<>();
        if (count("select count(*) from booking where user_id = :u and status not in ('LOCKED', 'LOCK_EXPIRED')", userId)
                + count("select count(*) from unlock_order where user_id = :u and paid_at is not null", userId) > 0) retained.add("BOOKINGS");
        if (count("select count(*) from community_report where reporter_id = :u", userId) > 0) retained.add("REPORTS");
        if (count("select count(*) from post where author_id = :u", userId) + count("select count(*) from post_comment where author_id = :u", userId) > 0) {
            retained.add("EVIDENCE");
        }
        return new ClosurePreview(openItems(userId), retained, isProvider(userId));
    }

    /**
     * 注销：重新验证后执行。立即撤销全部登录和导出链接，下架帖子和评论，删除私人数据，撤回会谈分享；
     * 预约、付款、退款记录和举报记录隔离保留。还有未处理完的预约或退款时工单为“处理中”，由客服按成交规则处理后完成。
     */
    @Transactional
    public Closed close(long userId, String reauth) {
        // 与收藏使用同一用户行锁，避免清空后、账号关闭前写入新收藏。
        if (db.sql("select id from app_user where id = :u and status = 'ACTIVE' for update")
                .param("u", userId).query(Long.class).optional().isEmpty()) throw ApiException.unauthorized();
        var user = active(userId);
        if (db.sql("select count(*) from growth_customer where user_id=:u and (checkout_id is not null or (state not in ('none','canceled','incomplete_expired') and cancel_end=false))")
                .param("u",userId).query(Long.class).single()>0)
            throw ApiException.conflict("SUBSCRIPTION_OPEN", "请先在会员页关闭续费或结束待支付订单");
        if (count("select count(*) from unlock_order where user_id = :u and status = 'WAITING'", userId) > 0) {
            throw ApiException.conflict("PAYMENT_PENDING", "付款还在确认中，请稍后再注销");
        }
        if (isProvider(userId)) throw ApiException.conflict("PROVIDER_CLOSURE", "服务者账号请先联系运营处理排班和结算");
        requireReauth(userId, reauth, true);
        var now = times.nowUtc();
        var open = openItems(userId);
        String emailHash = emailHash(user.getEmail());

        db.sql("update booking set share_text = null, share_revoked = true, share_version = share_version + 1, updated_at = :t where user_id = :u and share_text is not null and share_revoked = false")
                .param("u", userId).param("t", now).update();
        db.sql("update post set status = 'DELETED', updated_at = :t where author_id = :u and status <> 'DELETED'").param("u", userId).param("t", now).update();
        var answered = db.sql("select distinct post_id from post_comment where author_id=:u and status='VISIBLE'")
                .param("u",userId).query(Long.class).list();
        db.sql("update post_comment set status = 'DELETED' where author_id = :u and status in ('VISIBLE', 'PENDING')").param("u", userId).update();
        for (long id : answered) PostRules.refreshAnswered(db, id);
        db.sql("update community_profile set nickname = :n where user_id = :u").param("n", "closed-" + userId).param("u", userId).update();
        for (String sql : List.of(
                "delete from reader_application where user_id = :u",
                "delete from login_identity where user_id = :u",
                "delete from provider_application where user_id = :u",
                "update app_user set password_hash = null, keep_readings = null where id = :u",
                "delete from matter where user_id = :u",
                "delete from spread_draw where user_id = :u",
                "delete from spread_use where user_id = :u",
                "delete from growth_customer where user_id = :u",
                "delete from unlock_grant where user_id = :u",
                "delete from ad_view where user_id = :u",
                // 付过的单子作账务凭证留着，但不再留是哪一套测评；没付的直接删
                "delete from unlock_order where user_id = :u and paid_at is null",
                "update unlock_order set target = '' where user_id = :u",
                "delete from reading_meter where user_id = :u",
                "delete from spread_access where user_id = :u",
                "delete from tarot_saved where user_id = :u",
                "delete from journal_entry where user_id = :u",
                "delete from mood_day where user_id = :u",
                "delete from practice_log where user_id = :u",
                "delete from post_claim where user_id = :u",
                "delete from companion where user_id = :u",
                "delete from quiz_attempt where user_id = :u",
                "delete from growth_plan where user_id = :u",
                "delete from portrait_note where user_id = :u",
                "delete from notification where user_id = :u",
                "delete from waitlist where user_id = :u",
                "delete from booking_followup where user_id = :u",
                "update booking set share_text = null, fit = null, share_revoked = true where user_id = :u",
                "delete from post_bookmark where user_id = :u",
                "delete from post_reaction where user_id = :u",
                "delete from community_follow where follower_id = :u or followee_id = :u",
                "delete from community_block where user_id = :u or blocked_id = :u",
                "delete from data_export where user_id = :u",
                "delete from reauth_token where user_id = :u")) {
            db.sql(sql).param("u", userId).update();
        }
        pairs.forget(userId);
        db.sql("delete from daily_usage where subject_key = :k").param("k", "u:" + userId).update();
        db.sql("delete from login_code where email = :e").param("e", user.getEmail()).update();
        auth.revokeAll(userId);
        user.close(now);

        String ticket = Codes.next('C', now);
        String status = open.isEmpty() ? "DONE" : "PROCESSING";
        String items = open.isEmpty() ? null : String.join(",", open.stream().map(o -> o.type() + ":" + o.code()).toList());
        db.sql("""
                        insert into account_closure (ticket, user_id, email_hash, status, open_items, created_at, done_at)
                        values (:k, :u, :h, :s, :i, :t, :d)""")
                .param("k", ticket).param("u", userId).param("h", emailHash).param("s", status)
                .param("i", items == null ? null : items.substring(0, Math.min(500, items.length())))
                .param("t", now).param("d", "DONE".equals(status) ? now : null).update();
        // 邮件只写工单号和查询入口，不含其他内容
        log.info("[邮件未接入] 注销工单 {}（{}）已发往用户 {} 的原邮箱", ticket, status, userId);
        return new Closed(ticket, status);
    }

    /** 凭工单号和原邮箱（先收验证码）查询注销进度，不需要登录 */
    @Transactional(noRollbackFor = ApiException.class)
    public TicketStatus lookup(String ticket, String email, String code) {
        auth.checkCode(email, code);
        var row = db.sql("select ticket, status, open_items, created_at, done_at from account_closure where ticket = :k and email_hash = :h")
                .param("k", ticket == null ? "" : ticket.trim().toUpperCase(Locale.ROOT)).param("h", emailHash(email))
                .query(ClosureRow.class).optional()
                .orElseThrow(() -> ApiException.notFound("TICKET_NOT_FOUND", "没有找到这个工单"));
        return new TicketStatus(row.ticket(), row.status(), Times.iso(row.createdAt()), Times.iso(row.doneAt()));
    }

    /** 客服处理完未结事项后完成注销工单 */
    @Transactional
    public void finish(String ticket, long staffId) {
        int n = db.sql("update account_closure set status = 'DONE', done_at = :t, done_by = :s where ticket = :k and status = 'PROCESSING'")
                .param("t", times.nowUtc()).param("s", staffId).param("k", ticket).update();
        if (n != 1) throw ApiException.notFound("TICKET_NOT_FOUND", "没有找到处理中的这个工单");
    }

    @Transactional(readOnly = true)
    public List<ClosureRow> processing() {
        return db.sql("select ticket, status, open_items, created_at, done_at from account_closure where status = 'PROCESSING' order by created_at limit 200")
                .query(ClosureRow.class).list();
    }

    // ---------- 内部 ----------

    private List<OpenItem> openItems(long userId) {
        List<OpenItem> items = new ArrayList<>();
        var now = times.nowUtc();
        db.sql("""
                        select code, status, starts_at from booking where user_id = :u
                          and (status = 'CONFIRMING' or status = 'NO_SHOW_REVIEW' or (status in ('BOOKED', 'IN_PROGRESS') and ends_at > :now)
                               or settlement = 'FROZEN')
                        order by starts_at""")
                .param("u", userId).param("now", now).query(OpenRow.class).list()
                .forEach(r -> items.add(new OpenItem("BOOKING", r.code(), r.status(), Times.iso(r.startsAt()))));
        db.sql("""
                        select r.refund_no as code, r.status, r.created_at as starts_at from refund r join payment_order o on o.id = r.order_id
                        where o.user_id = :u and r.status <> 'SUCCEEDED' order by r.created_at""")
                .param("u", userId).query(OpenRow.class).list()
                .forEach(r -> items.add(new OpenItem("REFUND", r.code(), r.status(), Times.iso(r.startsAt()))));
        db.sql("""
                        select refund_no as code, refund_state as status, created_at as starts_at from unlock_order
                        where user_id = :u and refund_state in ('PENDING', 'FAILED') order by created_at""")
                .param("u", userId).query(OpenRow.class).list()
                .forEach(r -> items.add(new OpenItem("REFUND", r.code(), r.status(), Times.iso(r.startsAt()))));
        return items;
    }

    private boolean isProvider(long userId) {
        return count("select count(*) from provider where user_id = :u", userId) > 0;
    }

    private AppUser active(long userId) {
        return users.findById(userId).filter(AppUser::isActive).orElseThrow(ApiException::unauthorized);
    }

    private long count(String sql, long userId) {
        return db.sql(sql).param("u", userId).query(Long.class).single();
    }

    private List<Map<String, Object>> rows(String sql, Map<String, Object> params) {
        var spec = db.sql(sql);
        for (var e : params.entrySet()) spec = spec.param(e.getKey(), e.getValue());
        return spec.query().listOfRows().stream().map(PrivacyService::clean).toList();
    }

    /** 列名转成驼峰，时间统一成带 Z 的 UTC 字符串 */
    private static Map<String, Object> clean(Map<String, Object> row) {
        Map<String, Object> out = new LinkedHashMap<>();
        row.forEach((k, v) -> out.put(camel(k.toLowerCase(Locale.ROOT)), value(v)));
        return out;
    }

    private static Object value(Object v) {
        if (v instanceof Timestamp t) return Times.iso(t.toLocalDateTime());
        if (v instanceof LocalDateTime t) return Times.iso(t);
        if (v instanceof java.sql.Date d) return d.toLocalDate().toString();
        if (v instanceof LocalDate d) return d.toString();
        return v;
    }

    private static String camel(String snake) {
        var sb = new StringBuilder();
        boolean up = false;
        for (char c : snake.toCharArray()) {
            if (c == '_') up = true;
            else {
                sb.append(up ? Character.toUpperCase(c) : c);
                up = false;
            }
        }
        return sb.toString();
    }

    private String token() {
        byte[] raw = new byte[32];
        random.nextBytes(raw);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }

    static String emailHash(String email) {
        return Hashes.sha256Hex("closure:" + (email == null ? "" : email.trim().toLowerCase(Locale.ROOT)));
    }

    private static ApiException reauthRequired() {
        return new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "REAUTH_REQUIRED", "请先用邮箱验证码重新验证身份");
    }
}
