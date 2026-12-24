package com.soulatlys.quiz;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Content.Deep;
import com.soulatlys.content.Content.PairContent;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.pair.PairService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 测评的复核和发布（BRD：未复核的测评不上线）。复核按“测评 + 版本 + 语言”生效：题目换了版本要重新复核，
 * 复核人没看过的语言不开放。双人关系测评也走这里，代码是 pair。
 * 版本没换、内容却改了的也不算通过：计分或题数变了只能重新复核；题目、解读的文字变了先关掉，
 * 内容编辑确认只是错别字并写明改了什么之后恢复。标点、空白和标题、介绍改了不影响。
 */
@Service
public class QuizReviews {

    public static final String PAIR = "pair";
    /** 双人关系测评的题目版本，题目改了就加一 */
    public static final int PAIR_VERSION = 1;

    /** 换了一台服务器登记时，这台最多晚这么久知道 */
    private static final Duration FRESH = Duration.ofSeconds(30);
    private static final int MAX_NAME = 40;
    private static final int MAX_QUALIFICATION = 80;
    private static final int MAX_NOTE = 500;
    private static final int MAX_MINOR = 200;

    public enum Conclusion { APPROVED, CHANGES }

    /** 一种语言现在的情况：没有记录、需要修改、通过了；通过之后文字改过（可以确认只是错别字）、计分改过（要重新复核） */
    public enum State { NONE, CHANGES, APPROVED, REWORDED, REVISED }

    /** 用户看得到的复核人 */
    public record Reviewer(String name, String qualification, String reviewedOn) {}

    /** changed：复核之后这种语言有任何改动，包括不影响复核的标点和介绍。live：用户现在能不能做 */
    public record LangState(String lang, State state, boolean changed, boolean live) {}

    /** 复核之后确认过的错别字 */
    public record Minor(String lang, String note, String createdAt) {}

    public record Entry(long id, String version, List<String> langs, String name, String qualification, String reviewedOn,
                        Conclusion conclusion, String note, String createdAt, List<Minor> minors) {}

    public record Item(String slug, String title, String version, int questionCount, boolean paused, List<LangState> langs, List<Entry> history) {}

    /** required：这个环境没有复核就不开放 */
    public record Overview(boolean required, List<Item> items) {}

    /** 给复核人看的全部正文。quiz 和 pair 只有一个 */
    public record Sheet(String slug, String version, QuizDef quiz, Map<String, Deep> report, PairContent pair) {}

    /** 一次复核。consent：复核人同意公开姓名和资质 */
    public record Request(String version, List<String> langs, String name, String qualification, String reviewedOn,
                          Conclusion conclusion, String note, boolean consent) {}

    private record Row(long id, String slug, String version, String langs, String fingerprint, String reviewerName, String qualification,
                       LocalDate reviewedOn, String conclusion, String note, LocalDateTime createdAt) {
        boolean covers(Lang lang) {
            return Arrays.asList(langs.split(",")).contains(lang.tag());
        }

        boolean approved() {
            return Conclusion.APPROVED.name().equals(conclusion);
        }
    }

    /** 复核时，或确认错别字时的内容指纹 */
    private record Seen(long reviewId, String lang, String rules, String wording, String note, LocalDateTime createdAt) {}

    private record Print(String rules, String wording) {}

    /** rows 和 seen 都是新的在前 */
    private record Snapshot(long at, List<Row> rows, List<Seen> seen, Set<String> paused) {}

    private final JdbcClient db;
    private final Times times;
    private final ContentService content;
    private final AppProperties props;
    private volatile Snapshot cached;
    /** 正文随程序发布，运行中不会变，每种语言算一次就够 */
    private final Map<String, Print> prints = new ConcurrentHashMap<>();

    public QuizReviews(JdbcClient db, Times times, ContentService content, AppProperties props) {
        this.db = db;
        this.times = times;
        this.content = content;
        this.props = props;
    }

    public boolean open(String slug, String version, Lang lang) {
        var now = snapshot();
        return !now.paused().contains(slug) && (!props.requireReview() || state(now, slug, version, lang) == State.APPROVED);
    }

    public boolean pairOpen(Lang lang) {
        return open(PAIR, pairVersion(), lang);
    }

    public boolean pairReviewed(Lang lang) {
        return reviewer(PAIR, pairVersion(), lang).isPresent();
    }

    public void requirePair(Lang lang) {
        if (!pairOpen(lang)) throw notFound();
    }

    /** 复核仍然有效时，复核的人。内容改过、还没重新确认的不算 */
    public Optional<Reviewer> reviewer(String slug, String version, Lang lang) {
        var now = snapshot();
        return latest(now, slug, version, lang).filter(r -> state(now, slug, version, lang) == State.APPROVED)
                .map(r -> new Reviewer(r.reviewerName(), r.qualification(), r.reviewedOn().toString()));
    }

    // ---------- 运营后台 ----------

    public Overview overview(Lang lang) {
        cached = null;
        var now = snapshot();
        List<Item> items = new ArrayList<>();
        for (QuizDef q : content.quizzes(lang)) items.add(item(now, q.slug(), q.title(), q.version(), q.questions().size()));
        var pair = content.pair(lang);
        items.add(item(now, PAIR, null, pairVersion(), pair.parts().stream().mapToInt(p -> p.questions().size()).sum() + pair.care().questions().size()));
        return new Overview(props.requireReview(), items);
    }

    public Sheet sheet(String slug, Lang lang) {
        if (PAIR.equals(slug)) return new Sheet(slug, pairVersion(), null, null, content.pair(lang));
        QuizDef q = quiz(slug, lang);
        return new Sheet(slug, q.version(), q, reports(q, lang), null);
    }

    @Transactional
    public void record(long actor, String slug, Request r) {
        String version = version(slug);
        if (!version.equals(r.version())) throw ApiException.conflict("QUIZ_VERSION_CHANGED", "题目已经更新，请重新核对");
        var langs = langs(r.langs());
        String name = text(r.name(), MAX_NAME);
        String qualification = text(r.qualification(), MAX_QUALIFICATION);
        if (name == null || qualification == null || r.conclusion() == null) throw ApiException.badRequest("REVIEW_INCOMPLETE", "请写清楚复核人、资质和结论");
        String note = r.note() == null || r.note().isBlank() ? null : r.note().strip();
        if (note != null && note.length() > MAX_NOTE) throw ApiException.badRequest("NOTE_TOO_LONG", "内容太长了");
        if (r.conclusion() == Conclusion.CHANGES && note == null) throw ApiException.badRequest("REVIEW_NOTE_REQUIRED", "请写下需要修改什么");
        if (r.conclusion() == Conclusion.APPROVED && !r.consent()) throw ApiException.badRequest("REVIEW_CONSENT_REQUIRED", "需要复核人同意公开姓名和资质");
        LocalDate on = date(r.reviewedOn());
        var key = new GeneratedKeyHolder();
        db.sql("""
                        insert into quiz_review (slug, version, langs, fingerprint, reviewer_name, qualification, reviewed_on, conclusion, note, recorded_by, created_at)
                        values (:s, :v, :l, :f, :n, :q, :on, :c, :note, :u, :now)""")
                .param("s", slug).param("v", version).param("l", tags(langs)).param("f", fingerprint(slug, langs)).param("n", name)
                .param("q", qualification).param("on", on).param("c", r.conclusion().name()).param("note", note).param("u", actor)
                .param("now", times.nowUtc()).update(key, "id");
        for (Lang lang : langs) see(key.getKey().longValue(), slug, lang, null, actor);
        cached = null;
    }

    /** 内容编辑确认：复核之后只改了错别字，意思没有变。计分改过的不能这样恢复 */
    @Transactional
    public void minor(long actor, String slug, Lang lang, String note) {
        String version = version(slug);
        cached = null;
        var now = snapshot();
        if (state(now, slug, version, lang) != State.REWORDED) throw ApiException.conflict("STATE_CHANGED", "状态已变化，请刷新核对");
        String what = text(note, MAX_MINOR);
        if (what == null) throw ApiException.badRequest("REVIEW_MINOR_REQUIRED", "请写清楚改了哪些错别字");
        see(latest(now, slug, version, lang).orElseThrow().id(), slug, lang, what, actor);
        cached = null;
    }

    private void see(long reviewId, String slug, Lang lang, String note, long actor) {
        var print = print(slug, lang);
        db.sql("""
                        insert into quiz_review_text (review_id, lang, rules, wording, note, checked_by, created_at)
                        values (:r, :l, :rules, :wording, :note, :u, :now)""")
                .param("r", reviewId).param("l", lang.tag()).param("rules", print.rules()).param("wording", print.wording()).param("note", note)
                .param("u", actor).param("now", times.nowUtc()).update();
    }

    public void pause(long actor, String slug, boolean paused) {
        version(slug);
        if (paused) {
            db.sql("insert into quiz_pause (slug, paused_by, paused_at) values (:s, :u, :now) on duplicate key update slug = slug")
                    .param("s", slug).param("u", actor).param("now", times.nowUtc()).update();
        } else {
            db.sql("delete from quiz_pause where slug = :s").param("s", slug).update();
        }
        cached = null;
    }

    private Item item(Snapshot now, String slug, String title, String version, int questions) {
        boolean paused = now.paused().contains(slug);
        var langs = Arrays.stream(Lang.values()).map(lang -> {
            var r = latest(now, slug, version, lang);
            boolean changed = r.map(x -> !unchanged(slug, x)).orElse(false);
            return new LangState(lang.tag(), state(now, slug, version, lang), changed, open(slug, version, lang));
        }).toList();
        var history = now.rows().stream().filter(r -> r.slug().equals(slug)).map(r -> new Entry(r.id(), r.version(), List.of(r.langs().split(",")),
                r.reviewerName(), r.qualification(), r.reviewedOn().toString(), Conclusion.valueOf(r.conclusion()), r.note(), Times.iso(r.createdAt()),
                now.seen().stream().filter(s -> s.reviewId() == r.id() && s.note() != null).map(s -> new Minor(s.lang(), s.note(), Times.iso(s.createdAt()))).toList()))
                .toList();
        return new Item(slug, title, version, questions, paused, langs, history);
    }

    private static Optional<Row> latest(Snapshot now, String slug, String version, Lang lang) {
        return now.rows().stream().filter(r -> r.slug().equals(slug) && r.version().equals(version) && r.covers(lang)).findFirst();
    }

    private State state(Snapshot now, String slug, String version, Lang lang) {
        Row r = latest(now, slug, version, lang).orElse(null);
        if (r == null) return State.NONE;
        if (!r.approved()) return State.CHANGES;
        var seen = now.seen().stream().filter(s -> s.reviewId() == r.id() && s.lang().equals(lang.tag())).findFirst().orElse(null);
        // 早先的记录只有整份正文的指纹，分不清改了什么，有改动就重新复核
        if (seen == null) return unchanged(slug, r) ? State.APPROVED : State.REVISED;
        var print = print(slug, lang);
        if (!seen.rules().equals(print.rules())) return State.REVISED;
        return seen.wording().equals(print.wording()) ? State.APPROVED : State.REWORDED;
    }

    private boolean unchanged(String slug, Row r) {
        return r.fingerprint().equals(fingerprint(slug, langs(Arrays.asList(r.langs().split(",")))));
    }

    private Snapshot snapshot() {
        var s = cached;
        if (s != null && System.nanoTime() - s.at() < FRESH.toNanos()) return s;
        long at = System.nanoTime();
        var rows = db.sql("""
                select id, slug, version, langs, fingerprint, reviewer_name, qualification, reviewed_on, conclusion, note, created_at
                from quiz_review order by id desc""").query(Row.class).list();
        var seen = db.sql("select review_id, lang, rules, wording, note, created_at from quiz_review_text order by id desc").query(Seen.class).list();
        s = new Snapshot(at, rows, seen, new HashSet<>(db.sql("select slug from quiz_pause").query(String.class).list()));
        cached = s;
        return s;
    }

    private String version(String slug) {
        return PAIR.equals(slug) ? pairVersion() : quiz(slug, Lang.DEFAULT).version();
    }

    private static String pairVersion() {
        return "v" + PAIR_VERSION;
    }

    private QuizDef quiz(String slug, Lang lang) {
        return content.quiz(slug, lang).orElseThrow(QuizReviews::notFound);
    }

    private Map<String, Deep> reports(QuizDef q, Lang lang) {
        Map<String, Deep> all = new LinkedHashMap<>();
        q.behaviors().forEach(b -> all.put(b.key(), content.deep(q.slug(), b.key(), lang)));
        return all;
    }

    private static List<Lang> langs(List<String> tags) {
        var picked = Arrays.stream(Lang.values()).filter(l -> tags != null && tags.contains(l.tag())).toList();
        if (picked.isEmpty() || picked.size() != new HashSet<>(tags).size()) throw ApiException.badRequest("REVIEW_LANGS_REQUIRED", "请选择复核人看过的语言");
        return picked;
    }

    private static String tags(List<Lang> langs) {
        return langs.stream().map(Lang::tag).collect(Collectors.joining(","));
    }

    /** 用户看得到的正文，按语言的固定顺序接起来算 */
    private String fingerprint(String slug, List<Lang> langs) {
        var all = new StringBuilder();
        for (Lang lang : langs) {
            if (PAIR.equals(slug)) {
                all.append(content.pair(lang));
                continue;
            }
            QuizDef q = quiz(slug, lang);
            all.append(q.title()).append(q.intro()).append(q.source()).append(q.behaviors()).append(q.questions()).append(q.results())
                    .append(q.tie()).append(q.balanced()).append(reports(q, lang));
        }
        return sha(all);
    }

    private Print print(String slug, Lang lang) {
        return prints.computeIfAbsent(slug + " " + lang.tag(), k -> new Print(sha(rules(slug)), sha(wording(slug, lang))));
    }

    /** 怎么计分：题数、每个选项算什么、算几分，每个总分落在哪一档。各语言一样 */
    private StringBuilder rules(String slug) {
        var all = new StringBuilder();
        if (PAIR.equals(slug)) {
            var pair = content.pair(Lang.DEFAULT);
            pair.parts().forEach(p -> all.append(p.key()).append(p.questions().stream().map(q -> q.options().size()).toList()));
            return all.append(pair.care().questions().stream().map(q -> q.options().size()).toList()).append(PairService.rules());
        }
        QuizDef q = quiz(slug, Lang.DEFAULT);
        all.append(q.scaled()).append(q.focus());
        q.questions().forEach(x -> all.append('|').append(x.options().stream().map(o -> o.behavior() + o.value()).toList()));
        if (q.scaled()) {
            q.behaviors().forEach(b -> {
                all.append('|').append(b.key());
                for (int sum = q.items(b.key()); sum <= q.items(b.key()) * q.scale().size(); sum++) all.append(q.level(b.key(), sum)).append(',');
            });
        }
        return all;
    }

    /** 影响怎么作答、怎么理解结果的文字：题目、选项、解读、报告和来源说明。标题和介绍不算 */
    private StringBuilder wording(String slug, Lang lang) {
        var all = new StringBuilder();
        if (PAIR.equals(slug)) {
            words(all, content.pair(lang));
            return all;
        }
        QuizDef q = quiz(slug, lang);
        // 结果里有的项可以没有，不能用 List.of
        for (Object part : new Object[] {q.behaviors(), q.questions(), q.results(), q.tie(), q.balanced(), q.source(), reports(q, lang)}) words(all, part);
        return all;
    }

    /** 只留文字和数字，改标点、空格、换行都不影响；数字之间留一个点，免得“1–3”和“13”分不开。Map 按键排序，每次算出来都一样 */
    static void words(StringBuilder out, Object value) {
        switch (value) {
            case null -> { }
            case Map<?, ?> map -> new TreeMap<Object, Object>(map).forEach((k, v) -> {
                words(out, k);
                words(out, v);
            });
            case List<?> list -> list.forEach(v -> words(out, v));
            case Record r -> {
                for (var c : r.getClass().getRecordComponents()) {
                    try {
                        words(out, c.getAccessor().invoke(r));
                    } catch (ReflectiveOperationException e) {
                        throw new IllegalStateException(e);
                    }
                }
            }
            default -> out.append(value.toString().replaceAll("(?<=\\p{N})[^\\p{L}\\p{N}]+(?=\\p{N})", ".").replaceAll("[^\\p{L}\\p{N}.]+|(?<!\\p{N})\\.|\\.(?!\\p{N})", ""))
                    .append('|');
        }
    }

    private static String sha(CharSequence text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private LocalDate date(String value) {
        try {
            LocalDate on = LocalDate.parse(value == null ? "" : value);
            if (!on.isAfter(times.today())) return on;
        } catch (DateTimeParseException e) {
            // 和未来的日期一样处理
        }
        throw ApiException.badRequest("REVIEW_DATE_INVALID", "复核日期不对，不能晚于今天");
    }

    private static String text(String value, int max) {
        String s = value == null ? "" : value.strip();
        return s.isEmpty() || s.length() > max ? null : s;
    }

    private static ApiException notFound() {
        return ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在或还没上线");
    }
}
