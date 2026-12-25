package com.soulatlys.privacy;

import static java.util.Map.entry;
import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.transaction.annotation.Transactional;

/**
 * 注销不漏表。注销要删哪些数据是在 {@link PrivacyService#close} 里一张张写的，加了新表很容易忘。
 * 这里从数据库读出全部的表，给一个用户在每张表里放一行，注销后逐张检查还剩什么。
 *
 * <p>加了新表以后这个测试失败，说明要做一个决定：注销时删掉（改 PrivacyService），还是留着（写进 {@link #KEPT} 并说明原因，
 * 同时核对隐私政策）。整个测试在一个事务里，结束后回滚。
 */
@SpringBootTest
@Transactional
class ClosureCoversEveryTableTest {

    /** 注销后还留着的，和留着的原因。多了少了都算失败，免得这张表和实际不一致 */
    private static final Map<String, String> KEPT = Map.ofEntries(
            entry("booking.user_id", "预约是账务凭证，留给服务者的话和反馈会清空"),
            entry("payment_order.user_id", "付款凭证"),
            entry("refund.order_id", "退款凭证"),
            entry("money_log.booking_id", "财务的经办记录"),
            entry("room_presence.booking_id", "会谈时长是结算依据，只有时间"),
            entry("room_message.booking_id", "会谈结束 30 天后由定时任务删除"),
            entry("post.author_id", "帖子下架，留作处理举报的证据"),
            entry("post_revision.post_id", "跟着帖子"),
            entry("post_comment.author_id", "回应下架，留作处理举报的证据"),
            entry("community_alert.post_id", "危机提醒的处理记录，不含原文"),
            entry("community_profile.user_id", "昵称换成占位名"),
            entry("community_report.reporter_id", "举报案件"),
            entry("account_closure.user_id", "注销工单"));

    /** 不按用户检查的表，和原因 */
    private static final Map<String, String> NOT_CHECKED = Map.ofEntries(
            entry("app_user", "单独检查，见 theAccountRowKeepsNothingPersonal"),
            entry("flyway_schema_history", "迁移记录"),
            entry("provider", "服务者账号不能自助注销"),
            entry("service_slot", "服务者的档期"),
            entry("payout", "给服务者打款的记录"),
            entry("supervision_log", "服务者的督导记录"),
            entry("safety_alert", "会谈危机提醒，只有预约编号"),
            entry("payment_event", "渠道通知，只有单号和金额"),
            entry("password_attempt", "只有邮箱的哈希，一天后由定时任务删除"),
            entry("moderation_log", "版主的经办记录"),
            entry("quiz_review", "测评的复核记录"),
            entry("quiz_review_text", "测评的复核记录"),
            entry("quiz_pause", "测评的上线控制"),
            entry("visit_count", "每天的来访总数，没有账号和设备编号"));

    /** 没有外键、但存的是用户编号的列 */
    private static final Set<String> PEOPLE = Set.of("user_id", "author_id", "reporter_id", "follower_id", "followee_id", "blocked_id");

    /** 没有外键、存的也不是用户编号的数字列 */
    private static final Set<String> NOT_PEOPLE = Set.of("slot_id", "booking_id", "payout_id", "target_id", "provider_id", "exclude_id",
            "attempt_id", "post_id", "reply_to", "grant_id", "order_id", "ad_id", "share_version", "feedback_version");

    /** 随便填会挡住注销、或者不像真实数据的列 */
    private static final Map<String, Object> VALUES = Map.of(
            "growth_customer.state", "canceled",
            "post.status", "PUBLISHED",
            "post_comment.status", "VISIBLE");

    /** 这些表里的一行，和它所属的那条记录是同一个人的 */
    private static final Set<String> SAME_OWNER = Set.of("journal_event");

    /** 注销后账号这一行里允许留着的列；其余的必须是空的 */
    private static final Set<String> ACCOUNT_KEEPS = Set.of("id", "email", "display_name", "locale", "roles", "status",
            "terms_accepted_at", "created_at", "closed_at");

    private record Column(String table, String name, String type, Integer size, boolean optional) {}

    private record Row(String table, String column, Object value) {}

    @Autowired PrivacyService privacy;
    @Autowired AppUserRepository users;
    @Autowired EntityManager em;
    @Autowired JdbcClient db;
    @Autowired JdbcTemplate jdbc;
    @Autowired Times times;

    private final Map<String, List<Column>> tables = new TreeMap<>();
    /** “表.列” → 指向的表 */
    private final Map<String, String> parents = new HashMap<>();
    private AppUser me;
    private AppUser other;

    @BeforeEach
    void readTheSchema() {
        db.sql("""
                        select c.table_name as t, c.column_name as n, c.data_type as d, c.character_maximum_length as s,
                               case when c.is_nullable = 'YES' or c.column_default is not null then 1 else 0 end as o
                        from information_schema.columns c join information_schema.tables x
                          on x.table_schema = c.table_schema and x.table_name = c.table_name
                        where c.table_schema = schema() and x.table_type = 'BASE TABLE' order by c.table_name, c.ordinal_position""")
                .query((rs, i) -> new Column(rs.getString("t"), rs.getString("n"), rs.getString("d").toLowerCase(java.util.Locale.ROOT),
                        rs.getObject("s") == null ? null : (int) Math.min(rs.getLong("s"), 4000), rs.getInt("o") == 1))
                .list().forEach(c -> tables.computeIfAbsent(c.table(), k -> new ArrayList<>()).add(c));
        jdbc.execute((ConnectionCallback<Void>) con -> {
            for (String table : tables.keySet()) {
                try (var keys = con.getMetaData().getImportedKeys(con.getCatalog(), con.getSchema(), table)) {
                    while (keys.next()) parents.put(table + "." + keys.getString("FKCOLUMN_NAME"), keys.getString("PKTABLE_NAME"));
                }
            }
            return null;
        });
        assertThat(tables).hasSizeGreaterThan(50);
        me = member();
        other = member();
    }

    @Test
    void everyTableIsClearedOrKeptForAStatedReason() {
        var placed = new ArrayList<Row>();
        for (String table : tables.keySet()) {
            if (NOT_CHECKED.containsKey(table)) continue;
            var mine = tables.get(table).stream().filter(this::person).map(Column::name).toList();
            for (String column : mine) {
                Object value = identity(column, me);
                insert(table, Map.of(column, value), SAME_OWNER.contains(table) ? me : other);
                placed.add(new Row(table, column, value));
            }
            if (!mine.isEmpty()) continue;
            // 没有用户编号、跟着别的记录走的表，如牌阵里的牌、会谈里的消息：挂在这个用户的记录下面
            var link = tables.get(table).stream().filter(c -> !c.optional() && parents.containsKey(table + "." + c.name())).findFirst();
            assertThat(link).as("新表 %s 看不出和用户有没有关系。有关系的话加上外键；没有就写进 NOT_CHECKED 并说明原因", table).isPresent();
            long parent = insert(parents.get(table + "." + link.get().name()), Map.of(), me);
            insert(table, Map.of(link.get().name(), parent), me);
            placed.add(new Row(table, link.get().name(), parent));
        }
        assertThat(placed).hasSizeGreaterThan(40).allSatisfy(r -> assertThat(count(r)).as(r.toString()).isPositive());

        close();

        var left = new TreeSet<String>();
        for (Row r : placed) if (count(r) > 0) left.add(r.table() + "." + r.column());
        assertThat(left).as("注销后还留着的数据。多出来的要在 PrivacyService.close 里删掉，或写进 KEPT 并说明原因")
                .containsExactlyInAnyOrderElementsOf(KEPT.keySet());
    }

    @Test
    void theAccountRowKeepsNothingPersonal() {
        String email = me.getEmail(), name = me.getDisplayName();
        var columns = tables.get("app_user");
        for (Column c : columns) {
            if (!ACCOUNT_KEEPS.contains(c.name())) {
                db.sql("update app_user set " + c.name() + " = :v where id = :u").param("v", sample(c)).param("u", me.getId()).update();
            }
        }
        close();

        var row = db.sql("select * from app_user where id = :u").param("u", me.getId()).query().singleRow();
        for (Column c : columns) {
            if (!ACCOUNT_KEEPS.contains(c.name())) assertThat(row.get(c.name())).as("注销后 app_user.%s 没有清空", c.name()).isNull();
        }
        assertThat(row.get("email")).isNotEqualTo(email);
        assertThat(row.get("display_name")).isNotEqualTo(name);
        assertThat(row.get("roles")).isEqualTo("");
        assertThat(row.get("status")).isEqualTo("CLOSED");
    }

    /** 数字列要么有外键，要么说清楚存的是不是用户编号，不然上面的检查会漏掉它 */
    @Test
    void everyNumberThatCouldPointToAPersonIsAccountedFor() {
        var unknown = new TreeSet<String>();
        tables.values().forEach(columns -> columns.stream()
                .filter(c -> c.type().equals("bigint") && !c.name().equals("id") && !staff(c) && !person(c))
                .filter(c -> !parents.containsKey(c.table() + "." + c.name()) && !NOT_PEOPLE.contains(c.name()))
                .forEach(c -> unknown.add(c.table() + "." + c.name())));
        assertThat(unknown).as("新的数字列：存用户编号的加外键或写进 PEOPLE，不是的写进 NOT_PEOPLE").isEmpty();
    }

    private void close() {
        String token = UUID.randomUUID().toString();
        db.sql("insert into reauth_token (user_id, token_hash, expires_at, used, created_at) values (:u, :h, :e, false, :t)")
                .param("u", me.getId()).param("h", Hashes.sha256Hex(token)).param("e", times.nowUtc().plusMinutes(5)).param("t", times.nowUtc()).update();
        em.flush();
        // 让注销重新读一次账号，否则会用这里缓存的旧值盖过去，看不出漏清了哪一列
        em.clear();
        privacy.close(me.getId(), token);
        em.flush();
    }

    /** 经办人的编号留着：账号已经匿名，记录要能对上是谁办的 */
    private static boolean staff(Column c) {
        return c.name().endsWith("_by") || c.name().equals("actor_id");
    }

    private boolean person(Column c) {
        return !staff(c) && ("app_user".equals(parents.get(c.table() + "." + c.name())) || PEOPLE.contains(c.name())
                || c.name().equals("subject_key") || c.name().equals("email"));
    }

    private static Object identity(String column, AppUser who) {
        return switch (column) {
            case "subject_key" -> "u:" + who.getId();
            case "email" -> who.getEmail();
            default -> who.getId();
        };
    }

    /** 放一行。必填的列自动填上，需要上级记录的先建上级。返回编号；没有编号的表返回 0 */
    private long insert(String table, Map<String, Object> given, AppUser owner) {
        var values = new TreeMap<String, Object>(given);
        for (Column c : tables.get(table)) {
            String key = table + "." + c.name(), parent = parents.get(key);
            if (c.name().equals("id") || values.containsKey(c.name())) continue;
            if (VALUES.containsKey(key)) values.put(c.name(), VALUES.get(key));
            else if (c.optional()) continue;
            else if (person(c) || staff(c)) values.put(c.name(), identity(c.name(), owner));
            else if (parent != null) values.put(c.name(), insert(parent, Map.of(), owner));
            else values.put(c.name(), sample(c));
        }
        var sql = db.sql("insert into " + table + " (" + String.join(", ", values.keySet()) + ") values (:" + String.join(", :", values.keySet()) + ")")
                .params(values);
        if (tables.get(table).stream().noneMatch(c -> c.name().equals("id"))) {
            sql.update();
            return 0;
        }
        var key = new GeneratedKeyHolder();
        sql.update(key, "id");
        return key.getKey().longValue();
    }

    private Object sample(Column c) {
        String text = UUID.randomUUID().toString().replace("-", "").repeat(2);
        return switch (c.type()) {
            case "bigint", "int", "integer", "smallint" -> 1;
            case "boolean", "tinyint" -> true;
            case "date" -> times.today();
            case "datetime", "timestamp" -> times.nowUtc();
            case "varchar", "char", "character varying", "character", "text", "character large object" ->
                    text.substring(0, c.size() == null ? 32 : Math.min(c.size(), text.length()));
            default -> throw new IllegalStateException("没见过的列类型 " + c);
        };
    }

    private long count(Row r) {
        return db.sql("select count(*) from " + r.table() + " where " + r.column() + " = :v").param("v", r.value()).query(Long.class).single();
    }

    private AppUser member() {
        return users.saveAndFlush(new AppUser(UUID.randomUUID() + "@test.example", "member", "ja", times.nowUtc()));
    }
}
