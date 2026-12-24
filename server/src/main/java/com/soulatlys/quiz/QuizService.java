package com.soulatlys.quiz;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.Behavior;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.Content.ResultText;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 专业测评，题数不限，分两种：
 * 情境测评说“每种做法选了几次”，并列就如实显示并列（BRD B03）。
 * 维度测评按同意度计分，结果说每个维度落在 1–5 的哪个位置，不和别人比较，也不归成类型。
 * 题目和结果文案按请求的语言给出；记录里只存选项序号和各做法次数，换语言后仍能对比。
 */
@Service
public class QuizService {

    public static final Set<String> FEEDBACK = Set.of("HELPFUL", "NEUTRAL", "NOT_HELPFUL");

    /** reviewed：这种语言有真人复核记录。开发环境没有复核也开放，但搜索引擎只收录复核过的 */
    public record Summary(
            String slug, String title, String direction, String area, String topic, int questionCount, int minutes, String version, String glyph, boolean open,
            String kind, boolean reviewed) {}

    /**
     * 一种结果的一般说明，和谁做过无关。key 用在网址里：情境测评是做法（pursue），维度测评是维度加档位（worry-high）。
     * trait 是维度的名字，情境测评为 null；label 是做法或档位的名字。
     */
    public record Outcome(String key, String trait, String about, String label, String observation, String condition, String tip) {}

    public record Outcomes(String slug, String title, String kind, int questionCount, int minutes, String source, List<Outcome> outcomes) {}

    /** 分享到社区的测评结果卡：只有标题和各做法的次数，不含答题记录（PRD T07-6） */
    public record SharedQuiz(String slug, String title, List<Count> counts, List<String> top) {}

    public record Option(String label) {}

    public record Question(String id, String prompt, List<Option> options) {}

    public record Dimension(String label, String about) {}

    public record Detail(
            String slug,
            String title,
            String direction,
            String area,
            String topic,
            int questionCount,
            int minutes,
            String version,
            String glyph,
            boolean open,
            String intro,
            QuizReviews.Reviewer reviewer,
            List<Question> questions,
            String lastAttemptAt,
            String kind,
            /** 维度测评看哪几个方面；情境测评为空 */
            List<Dimension> dimensions,
            String source) {}

    /** score 是维度测评的平均分（1–5，一位小数），情境测评为 null */
    public record Count(String key, String label, int count, Double score) {}

    public record Basis(String question, String choice, String behavior) {}

    /**
     * 每一项的解读。情境测评按次数从多到少列出每种做法，只说什么时候合适，不写 observation（没选过的做法不能说“你更常”）；
     * 维度测评按维度列出，只看高分的测评（focus=HIGH）从高到低排；low、high 是两端的说法，position 是这次所在的一档。
     */
    public record Reading(
            String key, String label, String about, int count, Double score, String low, String high, String position,
            String observation, String condition, String tip,
            /** 对应哪一篇结果说明（Outcome 的 key），分享时用 */
            String outcome) {}

    public record Result(
            long attemptId,
            String slug,
            String title,
            String version,
            String createdAt,
            List<Count> counts,
            List<String> top,
            String observation,
            String condition,
            String tip,
            List<Basis> basis,
            boolean saved,
            String feedback, String feedbackReason, long feedbackVersion,
            String kind,
            List<Reading> readings,
            String source,
            /** 接下来可以做的另一套，note 说明能多看到什么（PRD F04 推荐关系）；登录用户都做过时为 null */
            Recommendation next,
            /** 有没有同意计入适应报告；不问的测评和游客结果为 null */
            Boolean study) {}

    public record Feedback(String value, String reason, long version) {}

    public record HistoryAttempt(long id, String createdAt, String version, List<Count> counts, boolean comparable) {}

    public record Row(String label, int before, int after, int diff, Double beforeScore, Double afterScore) {}

    public record Comparison(String previousAt, String currentAt, List<Row> rows) {}

    public record History(List<HistoryAttempt> attempts, Comparison comparison, String kind) {}

    /** 一项倾向：情境测评给 count，维度测评给 position */
    public record Trait(String label, int count, Double score, String position) {}

    /** 最近一次的结果。outdated 表示题目更新过，旧结果不再解读，observation 为 null */
    public record Latest(long attemptId, String createdAt, int times, boolean outdated, String observation, List<Trait> traits) {}

    public record PortraitQuiz(
            String slug, String title, String glyph, String kind, int questionCount, int minutes, String adds, boolean open, Latest latest) {}

    public record PortraitArea(String area, String direction, List<PortraitQuiz> quizzes) {}

    /** 「我的画像」：按方向放好每套测评最近一次的结果。seen 是做过至少一套的方向数 */
    public record Portrait(int seen, int total, List<PortraitArea> areas, Recommendation next) {}

    /**
     * 画像里一个特点的依据。id 是“测评.做法”，维度测评再加档位；情境测评给 count 和 total（选了几次、共几题），
     * 维度测评给 score 和 position。
     */
    public record Evidence(String id, String slug, String title, long attemptId, String createdAt, String label, int count, int total,
                           Double score, String position, String observation) {}

    /** 游客刚做完的一次，answers 只在那个标签页里有 */
    public record GuestAttempt(long id, List<Integer> answers) {}

    public record Claimed(long attemptId, String slug) {}

    public record Recommendation(String slug, String title, int questionCount, String note) {}

    private final ContentService content;
    private final QuizAttemptRepository attempts;
    private final Times times;
    private final QuizReviews reviews;

    public QuizService(ContentService content, QuizAttemptRepository attempts, Times times, QuizReviews reviews) {
        this.content = content;
        this.attempts = attempts;
        this.times = times;
        this.reviews = reviews;
    }

    public List<Summary> list(Lang lang) {
        return content.quizzes(lang).stream().map(q -> summary(q, lang)).toList();
    }

    @Transactional(readOnly = true)
    public Detail detail(String slug, Viewer viewer, Lang lang) {
        QuizDef q = openQuiz(slug, lang);
        String last = viewer.loggedIn()
                ? attempts.findFirstByUserIdAndQuizSlugOrderByCreatedAtDescIdDesc(viewer.userId(), slug)
                        .map(a -> Times.iso(a.getCreatedAt()))
                        .orElse(null)
                : null;
        var questions = q.questions().stream()
                .map(x -> new Question(x.id(), x.prompt(), x.options().stream().map(o -> new Option(o.label())).toList()))
                .toList();
        return new Detail(
                q.slug(), q.title(), q.direction(), q.area(), q.topic(), q.questions().size(), q.minutes(), q.version(), q.glyph(), true,
                q.intro(), reviews.reviewer(slug, q.version(), lang).orElse(null), questions, last,
                kind(q), q.scaled() ? q.behaviors().stream().map(b -> new Dimension(b.label(), b.about())).toList() : List.of(), q.source());
    }

    /** 每种结果是什么意思，给分享出去的说明页用。没有开放的测评拿不到 */
    public Outcomes outcomes(String slug, Lang lang) {
        QuizDef q = openQuiz(slug, lang);
        var list = q.behaviors().stream().flatMap(b -> (q.scaled() ? List.of(".LOW", ".MID", ".HIGH") : List.of("")).stream().map(level -> {
            ResultText t = q.results().get(b.key() + level);
            return new Outcome(outcomeKey(b.key() + level), q.scaled() ? b.label() : null, b.about(), q.scaled() ? t.label() : b.label(),
                    t.observation(), t.condition(), t.tip());
        })).toList();
        return new Outcomes(q.slug(), q.title(), kind(q), q.questions().size(), q.minutes(), q.source(), list);
    }

    public Result submit(String slug, Viewer viewer, List<Integer> answers, String version, Lang lang) {
        return submit(slug, viewer, answers, version, lang, null);
    }

    // Only the insert writes. Use the repository transaction so a concurrent duplicate
    // can be read in a fresh transaction after the unique constraint rejects the insert.
    public Result submit(String slug, Viewer viewer, List<Integer> answers, String version, Lang lang, java.util.UUID attemptKey) {
        QuizDef q = openQuiz(slug, lang);
        if (version != null && !version.equals(q.version())) {
            throw ApiException.conflict("QUIZ_VERSION_CHANGED", "题目已经更新，请重新作答");
        }
        if (answers == null || answers.size() != q.questions().size()) {
            throw ApiException.badRequest("ANSWERS_INCOMPLETE", "还有题目没有作答");
        }
        int wrong = invalidAt(q, answers);
        if (wrong >= 0) throw ApiException.badRequest("ANSWERS_INVALID", "第 " + (wrong + 1) + " 题的选择无效");
        if (!viewer.loggedIn()) viewer.subjectKey(); // 游客必须带设备编号

        String key = attemptKey == null ? null : attemptKey.toString();
        String counts = encode(q, count(q, answers));
        String choices = viewer.loggedIn() ? join(answers) : null;
        String client = viewer.loggedIn() ? null : viewer.clientId();
        QuizAttempt attempt = key == null ? null : attempts.findByAttemptKey(key).orElse(null);
        if (attempt == null) {
            try {
                attempt = attempts.saveAndFlush(new QuizAttempt(viewer.userId(), client, q.slug(), q.version(),
                        choices, counts, times.nowUtc(), key));
            } catch (org.springframework.dao.DataIntegrityViolationException conflict) {
                if (key == null) throw conflict;
                attempt = attempts.findByAttemptKey(key).orElseThrow(() -> conflict);
            }
        }
        // Guest retries use the supplied answers for the breakdown. Never persist individual choices.
        if (!Objects.equals(attempt.getUserId(), viewer.userId()) || !Objects.equals(attempt.getClientId(), client)
                || !attempt.getQuizSlug().equals(slug) || !attempt.getQuizVersion().equals(q.version())
                || !attempt.getCounts().equals(counts) || !Objects.equals(attempt.getAnswers(), choices)) {
            throw ApiException.conflict("QUIZ_ATTEMPT_CHANGED", "本次提交已处理，请重新开始测评");
        }
        return result(q, attempt, answers, viewer, lang);
    }

    /** 用某次结果渲染社区结果卡（按读者的语言）。scores 和 top 是分享当时算好的，之后加减题目也不会变；旧卡片没存就现算 */
    public java.util.Optional<SharedQuiz> sharedCard(
            String slug, Map<String, Integer> counts, Map<String, Double> scores, List<String> top, Lang lang) {
        return content.quiz(slug, lang).map(q -> new SharedQuiz(q.slug(), q.title(),
                scores == null ? counts(q, counts, Map.of()) : q.behaviors().stream()
                        .map(b -> new Count(b.key(), b.label(), counts.getOrDefault(b.key(), 0), scores.get(b.key()))).toList(),
                top == null ? top(q, counts) : top));
    }

    /** 登录用户重新打开自己的某次结果 */
    @Transactional(readOnly = true)
    public Result attempt(long id, Viewer viewer, Lang lang) {
        QuizAttempt a = owned(id, viewer);
        if (a.getAnswers() == null) throw ApiException.notFound("ATTEMPT_NOT_FOUND", "找不到这次测评");
        QuizDef q = content.quiz(a.getQuizSlug(), lang).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在"));
        if (!sameQuestions(q, a)) {
            throw ApiException.conflict("QUIZ_VERSION_CHANGED", "题目已经更新，旧版本的结果只保留次数");
        }
        List<Integer> answers = Arrays.stream(a.getAnswers().split(",")).map(Integer::valueOf).toList();
        return result(q, a, answers, viewer, lang);
    }

    @Transactional
    public Feedback feedback(long id, Viewer viewer, String value, String reason, long expected) {
        if (!FEEDBACK.contains(value) || (reason != null && (!"NOT_HELPFUL".equals(value)
                || !Set.of("SITUATION", "DIFFICULT", "UNCLEAR", "OTHER").contains(reason)))) {
            throw ApiException.badRequest("FEEDBACK_INVALID", "反馈选项无效");
        }
        var a = checkOwner(attempts.findLockedById(id), viewer);
        // 相同内容可安全重试；旧页面的不同意见不覆盖已送达的新选择。
        if (!value.equals(a.getFeedback()) || !Objects.equals(reason, a.getFeedbackReason())) {
            if (expected != a.getFeedbackVersion()) throw ApiException.conflict("FEEDBACK_CHANGED", "反馈已更新，请重新确认");
            a.setFeedback(value, reason);
        }
        return new Feedback(value, reason, a.getFeedbackVersion());
    }

    /**
     * 登录时带上这次浏览里做完的结果。要同时对得上设备编号和逐题选择算出的次数，否则跳过，
     * 所以同一台设备上别人早先做的不会混进来。重复请求结果相同。
     */
    @Transactional
    public List<Claimed> claim(Viewer viewer, List<GuestAttempt> items) {
        long userId = viewer.requireUser();
        List<Claimed> done = new ArrayList<>();
        for (var item : items.stream().sorted(java.util.Comparator.comparingLong(GuestAttempt::id)).toList()) {
            QuizAttempt a = attempts.findLockedById(item.id()).orElse(null);
            if (a == null) continue;
            if (a.getUserId() == null) {
                if (a.getClientId() == null || !a.getClientId().equals(viewer.clientId())) continue;
                QuizDef q = content.quiz(a.getQuizSlug(), Lang.DEFAULT).orElse(null);
                List<Integer> answers = item.answers();
                if (q == null || !sameQuestions(q, a) || answers == null || answers.size() != q.questions().size()
                        || invalidAt(q, answers) >= 0 || !encode(q, count(q, answers)).equals(a.getCounts())) continue;
                a.claim(userId, join(answers));
            } else if (a.getUserId() != userId) {
                continue;
            }
            done.add(new Claimed(a.getId(), a.getQuizSlug()));
        }
        return done;
    }

    /** 每套测评只取最近一次。没做过的也列出来，说明做完能多看到什么；没开放又没做过的不列 */
    @Transactional(readOnly = true)
    public Portrait portrait(Viewer viewer, Lang lang) {
        long userId = viewer.requireUser();
        var bySlug = attempts.findByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .collect(Collectors.groupingBy(QuizAttempt::getQuizSlug, LinkedHashMap::new, Collectors.toList()));
        Map<String, List<PortraitQuiz>> quizzes = new LinkedHashMap<>();
        Map<String, String> names = new LinkedHashMap<>();
        for (QuizDef q : content.quizzes(lang)) {
            var mine = bySlug.getOrDefault(q.slug(), List.of());
            boolean open = isOpen(q, lang);
            if (mine.isEmpty() && !open) continue;
            names.putIfAbsent(q.area(), q.direction());
            quizzes.computeIfAbsent(q.area(), k -> new ArrayList<>()).add(new PortraitQuiz(
                    q.slug(), q.title(), q.glyph(), kind(q), q.questions().size(), q.minutes(), q.adds(), open,
                    mine.isEmpty() ? null : latest(q, mine, lang)));
        }
        var areas = quizzes.entrySet().stream().map(e -> new PortraitArea(e.getKey(), names.get(e.getKey()), e.getValue())).toList();
        int seen = (int) areas.stream().filter(a -> a.quizzes().stream().anyMatch(x -> x.latest() != null)).count();
        String last = bySlug.isEmpty() ? null : bySlug.keySet().iterator().next();
        return new Portrait(seen, areas.size(), areas, next(last, bySlug.keySet(), false, lang));
    }

    /** 每套测评最近一次里最突出的几项。情境测评三种做法一样多时不列；维度测评不列居中的，最多三项 */
    @Transactional(readOnly = true)
    public List<Evidence> evidence(long userId, Lang lang) {
        var seen = new java.util.HashSet<String>();
        var list = new ArrayList<Evidence>();
        for (var a : attempts.findByUserIdOrderByCreatedAtDescIdDesc(userId)) {
            var q = content.quiz(a.getQuizSlug(), lang).orElse(null);
            if (!seen.add(a.getQuizSlug()) || q == null || !sameQuestions(q, a)) continue;
            var counts = decode(a.getCounts());
            var top = top(q, counts);
            if (!q.scaled() && top.size() == q.behaviors().size()) continue;
            var picked = q.scaled() ? notable(q, counts).limit(3).toList() : readings(q, counts).stream().filter(r -> top.contains(r.key())).toList();
            for (var r : picked) {
                list.add(new Evidence(q.slug() + "." + r.key() + (q.scaled() ? "." + q.level(r.key(), r.count()) : ""), q.slug(), q.title(), a.getId(),
                        Times.iso(a.getCreatedAt()), r.label(), r.count(), q.questions().size(), r.score(), q.scaled() ? r.position() : null,
                        text(q, r.key(), counts).observation()));
            }
        }
        return list;
    }

    private Latest latest(QuizDef q, List<QuizAttempt> mine, Lang lang) {
        QuizAttempt a = mine.get(0);
        if (!sameQuestions(q, a)) return new Latest(a.getId(), Times.iso(a.getCreatedAt()), mine.size(), true, null, List.of());
        var counts = decode(a.getCounts());
        return new Latest(a.getId(), Times.iso(a.getCreatedAt()), mine.size(), false, headline(q, counts, lang).observation(), traits(q, counts));
    }

    /** 最能说明这次结果的几项，最多三项。维度测评不列居中的维度，只看高分的测评只列偏高的 */
    private static List<Trait> traits(QuizDef q, Map<String, Integer> counts) {
        return notable(q, counts).limit(3).map(r -> new Trait(r.label(), r.count(), r.score(), r.position())).toList();
    }

    private static java.util.stream.Stream<Reading> notable(QuizDef q, Map<String, Integer> counts) {
        var list = readings(q, counts).stream().filter(r -> {
            if (!q.scaled()) return r.count() > 0;
            String level = q.level(r.key(), r.count());
            return q.highest() ? "HIGH".equals(level) : !"MID".equals(level);
        });
        if (q.scaled() && !q.highest()) {
            list = list.sorted(java.util.Comparator.comparingDouble(
                    (Reading r) -> Math.abs((double) r.count() / q.items(r.key()) - 3)).reversed());
        }
        return list;
    }

    @Transactional
    public void delete(long id, Viewer viewer) {
        viewer.requireUser();
        attempts.delete(owned(id, viewer));
    }

    @Transactional(readOnly = true)
    public History history(String slug, Viewer viewer, Lang lang) {
        long userId = viewer.requireUser();
        QuizDef q = content.quiz(slug, lang).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在"));
        var list = attempts.findByUserIdAndQuizSlugOrderByCreatedAtDescIdDesc(userId, slug);
        List<HistoryAttempt> items = new ArrayList<>();
        List<QuizAttempt> comparable = new ArrayList<>();
        for (QuizAttempt a : list) {
            boolean same = sameQuestions(q, a);
            if (same) comparable.add(a);
            items.add(new HistoryAttempt(a.getId(), Times.iso(a.getCreatedAt()), a.getQuizVersion(), counts(q, decode(a.getCounts()), sizes(a.getCounts())), same));
        }
        Comparison comparison = null;
        if (comparable.size() >= 2) {
            // 只和上一次同版本的记录比，只说多了或少了，不评价好坏
            var current = decode(comparable.get(0).getCounts());
            var previous = decode(comparable.get(1).getCounts());
            List<Row> rows = q.behaviors().stream().map(b -> {
                int before = previous.getOrDefault(b.key(), 0);
                int after = current.getOrDefault(b.key(), 0);
                return new Row(b.label(), before, after, after - before, score(q, b.key(), before), score(q, b.key(), after));
            }).toList();
            comparison = new Comparison(
                    Times.iso(comparable.get(1).getCreatedAt()), Times.iso(comparable.get(0).getCreatedAt()), rows);
        }
        return new History(items, comparison, kind(q));
    }

    /**
     * 占卜结果页推荐的测评。对应方向的测评还没开放时，先推荐第一套开放的测评。
     * 标题和提示语按语言给出。
     */
    public Recommendation recommend(String theme, Lang lang) {
        String slug = theme == null ? null : switch (theme) {
            case "LOVE" -> "intimacy";
            case "PEOPLE" -> "boundaries";
            case "WORK" -> "work-rhythm";
            case "SELF" -> "others-opinions";
            default -> null;
        };
        QuizDef q = slug == null ? null : content.quiz(slug, lang).filter(x -> isOpen(x, lang)).orElse(null);
        String note = null;
        if (q == null) {
            q = content.quizzes(lang).stream().filter(x -> isOpen(x, lang)).findFirst().orElse(null);
            // 一套开放的测评都没有时（例如复核信息还没补齐）不显示推荐
            if (q == null) return null;
            if (theme != null) note = content.phrases(lang).quizPreparing();
        }
        return new Recommendation(q.slug(), q.title(), q.questions().size(), note);
    }

    /** 这套测评至少有一种语言开放 */
    public boolean open(String slug) {
        return java.util.Arrays.stream(Lang.values()).anyMatch(lang -> open(slug, lang));
    }

    public boolean open(String slug, Lang lang) {
        return content.quiz(slug, lang).filter(q -> isOpen(q, lang)).isPresent();
    }

    /** 做过这套测评，而且题目没更新过，能按现在的题目解读 */
    public boolean answered(long userId, String slug) {
        return latest(userId, slug) != null;
    }

    /** 某一次作答；id 为 null 时取最近一次能解读的 */
    QuizAttempt pick(Viewer viewer, String slug, Long id) {
        if (id == null) {
            var a = latest(viewer.requireUser(), slug);
            if (a == null) throw ApiException.notFound("ATTEMPT_NOT_FOUND", "请先做一次这套测评");
            return a;
        }
        viewer.requireUser();
        var a = owned(id, viewer);
        if (!a.getQuizSlug().equals(slug) || a.getAnswers() == null) throw ApiException.notFound("ATTEMPT_NOT_FOUND", "找不到这次测评");
        if (!sameQuestions(content.quiz(slug, Lang.DEFAULT).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在")), a)) {
            throw ApiException.conflict("QUIZ_VERSION_CHANGED", "题目已经更新，请重新做一次");
        }
        return a;
    }

    private QuizAttempt latest(long userId, String slug) {
        var q = content.quiz(slug, Lang.DEFAULT).orElse(null);
        return q == null ? null : attempts.findByUserIdAndQuizSlugOrderByCreatedAtDescIdDesc(userId, slug).stream()
                .filter(a -> a.getAnswers() != null && sameQuestions(q, a)).findFirst().orElse(null);
    }

    /** 记录和现在的题目能否对上。加减题目时忘了升级版本，题数也会对不上，不能按现在的题目重算 */
    private static boolean sameQuestions(QuizDef q, QuizAttempt a) {
        return q.version().equals(a.getQuizVersion())
                && (a.getAnswers() == null || a.getAnswers().split(",").length == q.questions().size());
    }

    /** 结果最上面的一段：最突出的一项，都居中或并列时用各自的文案 */
    private ResultText headline(QuizDef q, Map<String, Integer> counts, Lang lang) {
        List<String> top = top(q, counts);
        if (top.isEmpty()) return q.balanced();
        if (top.size() == 1) return text(q, top.get(0), counts);
        String labels = content.phrases(lang).labels(top.stream().map(k -> q.behavior(k).label()).toList());
        return new ResultText(q.tie().observation().replace("{labels}", labels), q.tie().condition(), q.tie().tip(), null);
    }

    private Result result(QuizDef q, QuizAttempt attempt, List<Integer> answers, Viewer viewer, Lang lang) {
        Map<String, Integer> counts = count(q, answers);
        ResultText main = headline(q, counts, lang);
        Set<String> done = !viewer.loggedIn() ? Set.of()
                : attempts.findByUserIdOrderByCreatedAtDescIdDesc(viewer.userId()).stream().map(QuizAttempt::getQuizSlug).collect(Collectors.toSet());

        List<Basis> basis = new ArrayList<>();
        for (int i = 0; i < answers.size(); i++) {
            var question = q.questions().get(i);
            var option = question.options().get(answers.get(i));
            basis.add(new Basis(question.prompt(), option.label(), q.behavior(option.behavior()).label()));
        }
        return new Result(
                attempt.getId(), q.slug(), q.title(), q.version(), Times.iso(attempt.getCreatedAt()), counts(q, counts, Map.of()), top(q, counts),
                main.observation(), main.condition(), main.tip(), basis, viewer.loggedIn(), attempt.getFeedback(), attempt.getFeedbackReason(), attempt.getFeedbackVersion(),
                kind(q), readings(q, counts), q.source(), next(q.slug(), done, true, lang), QuizStudy.state(attempt));
    }

    static String kind(QuizDef q) {
        return q.scaled() ? "SCALE" : "CHOICE";
    }

    private static Double score(QuizDef q, String key, int sum) {
        return score(q, sum, q.items(key));
    }

    private static Double score(QuizDef q, int sum, int items) {
        return q.scaled() ? Math.round(sum * 10.0 / items) / 10.0 : null;
    }

    private static ResultText text(QuizDef q, String key, Map<String, Integer> counts) {
        return q.results().get(textKey(q, key, counts));
    }

    private static String textKey(QuizDef q, String key, Map<String, Integer> counts) {
        return q.scaled() ? key + "." + q.level(key, counts.getOrDefault(key, 0)) : key;
    }

    private static String outcomeKey(String textKey) {
        return textKey.toLowerCase(java.util.Locale.ROOT).replace('.', '-');
    }

    /**
     * 情境测评取次数最多的做法。维度测评取离中点最远的维度，都居中时为空；
     * 只看高分的测评取分数最高的几项，没有一项偏高时为空。
     * 相同就一起列出，不随机挑一个。
     */
    static List<String> top(QuizDef q, Map<String, Integer> counts) {
        // 各维度题数可以不同，所以比平均分。乘上各题数的最小公倍数，用整数比，避免小数误差漏掉并列
        long common = q.scaled() ? q.behaviors().stream().mapToLong(b -> q.items(b.key())).reduce(1, QuizService::lcm) : 1;
        java.util.function.ToLongFunction<String> weight = key -> {
            long n = counts.getOrDefault(key, 0);
            if (!q.scaled()) return n;
            long k = q.items(key);
            return (q.highest() ? n : Math.abs(n - 3 * k)) * (common / k);
        };
        List<String> keys = q.behaviors().stream().map(Behavior::key)
                .filter(k -> {
                    if (!q.scaled()) return true;
                    String level = q.level(k, counts.getOrDefault(k, 0));
                    return q.highest() ? "HIGH".equals(level) : !"MID".equals(level);
                }).toList();
        long max = keys.stream().mapToLong(weight).max().orElse(0);
        return keys.stream().filter(k -> weight.applyAsLong(k) == max).toList();
    }

    private static long lcm(long a, long b) {
        return java.math.BigInteger.valueOf(a).divide(java.math.BigInteger.valueOf(a).gcd(java.math.BigInteger.valueOf(b))).longValue() * b;
    }

    static List<Reading> readings(QuizDef q, Map<String, Integer> counts) {
        var list = q.behaviors().stream().map(b -> {
            int n = counts.getOrDefault(b.key(), 0);
            ResultText t = text(q, b.key(), counts);
            boolean s = q.scaled();
            return new Reading(b.key(), b.label(), b.about(), n, score(q, b.key(), n),
                    s ? q.results().get(b.key() + ".LOW").label() : null, s ? q.results().get(b.key() + ".HIGH").label() : null,
                    t.label(), s ? t.observation() : null, t.condition(), t.tip(), outcomeKey(textKey(q, b.key(), counts)));
        });
        if (q.scaled() && !q.highest()) return list.toList();
        return list.sorted(java.util.Comparator.comparingDouble(
                (Reading r) -> q.scaled() ? (double) r.count() / q.items(r.key()) : r.count()).reversed()).toList();
    }

    /**
     * 接下来做哪一套，跳过做过的。结果页先推荐同方向的（deeper），画像里先推荐还没看过的方向。
     * 从刚做完的那套往后数，到头再从第一套开始，这样游客也能依次看到每一套。
     */
    private Recommendation next(String from, Set<String> done, boolean deeper, Lang lang) {
        var all = content.quizzes(lang);
        int at = all.stream().map(QuizDef::slug).toList().indexOf(from);
        List<QuizDef> left = new ArrayList<>();
        for (int i = 1; i <= all.size(); i++) {
            QuizDef q = all.get((at + i) % all.size());
            if (isOpen(q, lang) && !q.slug().equals(from) && !done.contains(q.slug())) left.add(q);
        }
        String area = at < 0 ? null : all.get(at).area();
        Set<String> seen = all.stream().filter(q -> done.contains(q.slug())).map(QuizDef::area).collect(Collectors.toSet());
        return left.stream().filter(q -> deeper && q.area().equals(area)).findFirst()
                .or(() -> left.stream().filter(q -> !seen.contains(q.area())).findFirst())
                .or(() -> left.stream().findFirst())
                .map(q -> new Recommendation(q.slug(), q.title(), q.questions().size(), q.adds()))
                .orElse(null);
    }

    private QuizAttempt owned(long id, Viewer viewer) {
        return checkOwner(attempts.findById(id), viewer);
    }

    private QuizAttempt checkOwner(java.util.Optional<QuizAttempt> row, Viewer viewer) {
        QuizAttempt a = row.orElseThrow(() -> ApiException.notFound("ATTEMPT_NOT_FOUND", "找不到这次测评"));
        boolean mine = viewer.loggedIn()
                ? Objects.equals(a.getUserId(), viewer.userId())
                : a.getUserId() == null && a.getClientId() != null && a.getClientId().equals(viewer.clientId());
        if (!mine) throw ApiException.notFound("ATTEMPT_NOT_FOUND", "找不到这次测评");
        return a;
    }

    private QuizDef openQuiz(String slug, Lang lang) {
        return content.quiz(slug, lang).filter(q -> isOpen(q, lang)).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在或还没上线"));
    }

    private boolean isOpen(QuizDef q, Lang lang) {
        return q.open() && reviews.open(q.slug(), q.version(), lang);
    }

    private Summary summary(QuizDef q, Lang lang) {
        return new Summary(q.slug(), q.title(), q.direction(), q.area(), q.topic(), q.questions().size(), q.minutes(), q.version(), q.glyph(), isOpen(q, lang), kind(q),
                reviews.reviewer(q.slug(), q.version(), lang).isPresent());
    }

    /** 第一个无效的选择在哪一题，都有效时为 -1。题数要先核对 */
    private static int invalidAt(QuizDef q, List<Integer> answers) {
        for (int i = 0; i < answers.size(); i++) {
            Integer a = answers.get(i);
            if (a == null || a < 0 || a >= q.questions().get(i).options().size()) return i;
        }
        return -1;
    }

    private static String join(List<Integer> answers) {
        return answers.stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    static Map<String, Integer> count(QuizDef q, List<Integer> answers) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (Behavior b : q.behaviors()) counts.put(b.key(), 0);
        for (int i = 0; i < answers.size(); i++) {
            var option = q.questions().get(i).options().get(answers.get(i));
            counts.merge(option.behavior(), option.value(), Integer::sum);
        }
        return counts;
    }

    /** sizes 是作答当时各维度的题数，没有的按现在的题数算 */
    private static List<Count> counts(QuizDef q, Map<String, Integer> counts, Map<String, Integer> sizes) {
        return q.behaviors().stream().map(b -> {
            int n = counts.getOrDefault(b.key(), 0);
            return new Count(b.key(), b.label(), n, score(q, n, sizes.getOrDefault(b.key(), q.items(b.key()))));
        }).toList();
    }

    /** 情境测评存“做法:次数”；维度测评存“维度:总分/题数”，以后加减题目时旧记录的平均分不变 */
    private static String encode(QuizDef q, Map<String, Integer> counts) {
        return counts.entrySet().stream()
                .map(e -> e.getKey() + ":" + e.getValue() + (q.scaled() ? "/" + q.items(e.getKey()) : ""))
                .collect(Collectors.joining(","));
    }

    static Map<String, Integer> decode(String text) {
        return numbers(text, 0);
    }

    private static Map<String, Integer> sizes(String text) {
        return numbers(text, 1);
    }

    private static Map<String, Integer> numbers(String text, int at) {
        Map<String, Integer> map = new LinkedHashMap<>();
        for (String part : text.split(",")) {
            String[] kv = part.split(":");
            if (kv.length != 2) continue;
            String[] n = kv[1].split("/");
            if (n.length > at) map.put(kv[0], Integer.parseInt(n[at]));
        }
        return map;
    }
}
