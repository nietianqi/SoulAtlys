package com.soulatlys.visit;

import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 匿名的来访统计：从哪里来、先打开哪个公开页面的人，有多少用了工具，有多少注册了。
 * 只把当天的总数加一，不保存设备编号、账号、IP 地址和具体时间，所以查不出某个人做了什么。
 * 网页自己报上来的数，谁都可以伪造，只用来看趋势，不能当账目。
 */
@Service
public class VisitCounts {

    static final int DAYS = 28;
    /** 一天最多记多少种不同的来法，防止有人拿编造的地址把表撑大。正常一天用不到零头 */
    static final int ROWS_PER_DAY = 5000;

    public enum Step { VISIT, USE, JOIN }

    /** AI 是 ChatGPT 这类对话工具，SEARCH 是其他搜索引擎，LINK 是其他网站，DIRECT 是没有带来源的 */
    public enum Source { GOOGLE, BING, YAHOO, BAIDU, NAVER, SEARCH, AI, LINK, DIRECT }

    /** page 是不带语言的地址，例如 /tarot/daily。不收录的页面只报空字符串，这里也只收长得像地址的 */
    public record Visit(Step step, String lang, Source source, String page) {}

    public record BySource(String lang, String source, int visits, int uses, int joins) {}

    public record ByPage(String lang, String page, int visits, int uses, int joins) {}

    public record Summary(int days, List<BySource> sources, List<ByPage> pages) {}

    private static final Pattern PAGE = Pattern.compile("(/[a-z0-9-]+)*/?");
    private static final Pattern ROBOT = Pattern.compile("bot|crawl|spider|slurp|headless|lighthouse", Pattern.CASE_INSENSITIVE);

    private final JdbcClient db;
    private final Times times;

    public VisitCounts(JdbcClient db, Times times) {
        this.db = db;
        this.times = times;
    }

    /**
     * 格式不对的和爬虫的直接不记，也不报错：这不是用户的操作。
     * 不开事务：先改后插放在同一个事务里，两个人同时带来新的一行时 MySQL 会判成死锁。
     */
    public void add(Visit v, String agent) {
        if (v.step() == null || v.source() == null || v.page() == null || v.page().length() > 80 || !PAGE.matcher(v.page()).matches()) return;
        if (Lang.fromTag(v.lang()).isEmpty() || agent == null || ROBOT.matcher(agent).find()) return;
        String column = switch (v.step()) {
            case VISIT -> "visits";
            case USE -> "uses";
            case JOIN -> "joins";
        };
        var day = times.today();
        String same = " where tokyo_date = :day and lang = :lang and source = :source and page = :page";
        if (db.sql("update visit_count set " + column + " = " + column + " + 1" + same)
                .param("day", day).param("lang", v.lang()).param("source", v.source().name()).param("page", v.page()).update() > 0) return;
        if (db.sql("select count(*) from visit_count where tokyo_date = :day").param("day", day).query(Integer.class).single() >= ROWS_PER_DAY) return;
        db.sql("insert into visit_count (tokyo_date, lang, source, page, visits, uses, joins) values (:day, :lang, :source, :page, :visits, :uses, :joins)"
                        + " on duplicate key update " + column + " = " + column + " + 1")
                .param("day", day).param("lang", v.lang()).param("source", v.source().name()).param("page", v.page())
                .param("visits", v.step() == Step.VISIT ? 1 : 0).param("uses", v.step() == Step.USE ? 1 : 0).param("joins", v.step() == Step.JOIN ? 1 : 0)
                .update();
    }

    /** 最近 28 天，按来源和按先打开的页面各看一遍 */
    @Transactional(readOnly = true)
    public Summary summary() {
        var from = times.today().minusDays(DAYS - 1);
        String sums = "sum(visits) as visits, sum(uses) as uses, sum(joins) as joins from visit_count where tokyo_date >= :from";
        return new Summary(DAYS,
                db.sql("select lang, source, " + sums + " group by lang, source order by visits desc, lang, source")
                        .param("from", from).query(BySource.class).list(),
                db.sql("select lang, page, " + sums + " and page <> '' group by lang, page order by visits desc, uses desc, page limit 50")
                        .param("from", from).query(ByPage.class).list());
    }
}
