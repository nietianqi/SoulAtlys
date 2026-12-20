package com.soulatlys.quiz;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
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
 * 专业测评（M1 首批三套，每套 6 题）。结果只说“六次选择里每种做法出现几次”，
 * 不给分数、不贴标签；并列就如实显示并列（BRD B03）。
 * 题目和结果文案按请求的语言给出；记录里只存选项序号和各做法次数，换语言后仍能对比。
 */
@Service
public class QuizService {

    public static final Set<String> FEEDBACK = Set.of("HELPFUL", "NEUTRAL", "NOT_HELPFUL");

    public record Summary(
            String slug, String title, String direction, String area, String topic, int questionCount, int minutes, String version, String glyph, boolean open) {}

    /** 分享到社区的测评结果卡：只有标题和各做法的次数，不含答题记录（PRD T07-6） */
    public record SharedQuiz(String slug, String title, List<Count> counts, List<String> top) {}

    public record Option(String label) {}

    public record Question(String id, String prompt, List<Option> options) {}

    public record ReviewerDto(String name, String qualification, String reviewedOn) {}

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
            ReviewerDto reviewer,
            List<Question> questions,
            String lastAttemptAt) {}

    public record Count(String key, String label, int count) {}

    public record Basis(String question, String choice, String behavior) {}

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
            String feedback, String feedbackReason, long feedbackVersion) {}

    public record Feedback(String value, String reason, long version) {}

    public record HistoryAttempt(long id, String createdAt, String version, List<Count> counts, boolean comparable) {}

    public record Row(String label, int before, int after, int diff) {}

    public record Comparison(String previousAt, String currentAt, List<Row> rows) {}

    public record History(List<HistoryAttempt> attempts, Comparison comparison) {}

    public record Recommendation(String slug, String title, int questionCount, String note) {}

    private final ContentService content;
    private final QuizAttemptRepository attempts;
    private final Times times;
    private final AppProperties props;

    public QuizService(ContentService content, QuizAttemptRepository attempts, Times times, AppProperties props) {
        this.content = content;
        this.attempts = attempts;
        this.times = times;
        this.props = props;
    }

    public List<Summary> list(Lang lang) {
        return content.quizzes(lang).stream().map(this::summary).toList();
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
        var r = q.reviewer();
        return new Detail(
                q.slug(), q.title(), q.direction(), q.area(), q.topic(), q.questions().size(), q.minutes(), q.version(), q.glyph(), true,
                q.intro(), r == null ? null : new ReviewerDto(r.name(), r.qualification(), r.reviewedOn()), questions, last);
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
        for (int i = 0; i < answers.size(); i++) {
            Integer a = answers.get(i);
            if (a == null || a < 0 || a >= q.questions().get(i).options().size()) {
                throw ApiException.badRequest("ANSWERS_INVALID", "第 " + (i + 1) + " 题的选择无效");
            }
        }
        if (!viewer.loggedIn()) viewer.subjectKey(); // 游客必须带设备编号

        String key = attemptKey == null ? null : attemptKey.toString();
        String counts = encode(count(q, answers));
        String choices = viewer.loggedIn() ? answers.stream().map(String::valueOf).collect(Collectors.joining(",")) : null;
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
        return result(q, attempt, answers, viewer.loggedIn(), lang);
    }

    /** 用某次结果的次数渲染社区结果卡（按读者的语言） */
    public java.util.Optional<SharedQuiz> sharedCard(String slug, Map<String, Integer> counts, Lang lang) {
        return content.quiz(slug, lang).map(q -> {
            List<Count> list = q.behaviors().stream()
                    .map(b -> new Count(b.key(), b.label(), counts.getOrDefault(b.key(), 0))).toList();
            int max = list.stream().mapToInt(Count::count).max().orElse(0);
            return new SharedQuiz(q.slug(), q.title(), list, list.stream().filter(c -> c.count() == max).map(Count::key).toList());
        });
    }

    /** 登录用户重新打开自己的某次结果 */
    @Transactional(readOnly = true)
    public Result attempt(long id, Viewer viewer, Lang lang) {
        QuizAttempt a = owned(id, viewer);
        if (a.getAnswers() == null) throw ApiException.notFound("ATTEMPT_NOT_FOUND", "找不到这次测评");
        QuizDef q = content.quiz(a.getQuizSlug(), lang).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在"));
        if (!q.version().equals(a.getQuizVersion())) {
            throw ApiException.conflict("QUIZ_VERSION_CHANGED", "题目已经更新，旧版本的结果只保留次数");
        }
        List<Integer> answers = Arrays.stream(a.getAnswers().split(",")).map(Integer::valueOf).toList();
        return result(q, a, answers, true, lang);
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
            boolean same = q.version().equals(a.getQuizVersion());
            if (same) comparable.add(a);
            items.add(new HistoryAttempt(a.getId(), Times.iso(a.getCreatedAt()), a.getQuizVersion(), counts(q, decode(a.getCounts())), same));
        }
        Comparison comparison = null;
        if (comparable.size() >= 2) {
            // 只和上一次同版本的记录比，只说多了或少了，不评价好坏
            var current = decode(comparable.get(0).getCounts());
            var previous = decode(comparable.get(1).getCounts());
            List<Row> rows = q.behaviors().stream().map(b -> {
                int before = previous.getOrDefault(b.key(), 0);
                int after = current.getOrDefault(b.key(), 0);
                return new Row(b.label(), before, after, after - before);
            }).toList();
            comparison = new Comparison(
                    Times.iso(comparable.get(1).getCreatedAt()), Times.iso(comparable.get(0).getCreatedAt()), rows);
        }
        return new History(items, comparison);
    }

    /**
     * 占卜结果页推荐的测评。学业职业、自我认知方向的测评还在准备，先推荐第一套开放的测评。
     * 标题和提示语按语言给出。
     */
    public Recommendation recommend(String theme, Lang lang) {
        String slug = theme == null ? null : switch (theme) {
            case "LOVE" -> "intimacy";
            case "PEOPLE" -> "boundaries";
            default -> null;
        };
        QuizDef q = slug == null ? null : content.quiz(slug, lang).filter(this::isOpen).orElse(null);
        String note = null;
        if (q == null) {
            q = content.quizzes(lang).stream().filter(this::isOpen).findFirst().orElse(null);
            // 一套开放的测评都没有时（例如复核信息还没补齐）不显示推荐
            if (q == null) return null;
            if (theme != null) note = content.phrases(lang).quizPreparing();
        }
        return new Recommendation(q.slug(), q.title(), q.questions().size(), note);
    }

    private Result result(QuizDef q, QuizAttempt attempt, List<Integer> answers, boolean saved, Lang lang) {
        Map<String, Integer> counts = count(q, answers);
        int max = counts.values().stream().max(Integer::compare).orElse(0);
        List<String> top = counts.entrySet().stream().filter(e -> e.getValue() == max).map(Map.Entry::getKey).toList();

        String observation;
        String condition;
        String tip;
        if (top.size() == 1) {
            ResultText text = q.results().get(top.get(0));
            observation = text.observation();
            condition = text.condition();
            tip = text.tip();
        } else {
            String labels = content.phrases(lang).labels(top.stream().map(k -> q.behavior(k).label()).toList());
            observation = q.tie().observation().replace("{labels}", labels);
            condition = q.tie().condition();
            tip = q.tie().tip();
        }

        List<Basis> basis = new ArrayList<>();
        for (int i = 0; i < answers.size(); i++) {
            var question = q.questions().get(i);
            var option = question.options().get(answers.get(i));
            basis.add(new Basis(question.prompt(), option.label(), q.behavior(option.behavior()).label()));
        }
        return new Result(
                attempt.getId(), q.slug(), q.title(), q.version(), Times.iso(attempt.getCreatedAt()), counts(q, counts), top,
                observation, condition, tip, basis, saved, attempt.getFeedback(), attempt.getFeedbackReason(), attempt.getFeedbackVersion());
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
        return content.quiz(slug, lang).filter(this::isOpen).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在或还没上线"));
    }

    private boolean isOpen(QuizDef q) {
        if (!q.open()) return false;
        if (!props.requireReview()) return true;
        var r = q.reviewer();
        if (r == null || r.name() == null || r.name().isBlank() || r.qualification() == null
                || r.qualification().isBlank() || r.reviewedOn() == null) return false;
        try {
            return !java.time.LocalDate.parse(r.reviewedOn()).isAfter(times.today());
        } catch (java.time.format.DateTimeParseException invalid) {
            return false;
        }
    }

    private Summary summary(QuizDef q) {
        return new Summary(q.slug(), q.title(), q.direction(), q.area(), q.topic(), q.questions().size(), q.minutes(), q.version(), q.glyph(), isOpen(q));
    }

    private static Map<String, Integer> count(QuizDef q, List<Integer> answers) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (Behavior b : q.behaviors()) counts.put(b.key(), 0);
        for (int i = 0; i < answers.size(); i++) {
            String key = q.questions().get(i).options().get(answers.get(i)).behavior();
            counts.merge(key, 1, Integer::sum);
        }
        return counts;
    }

    private static List<Count> counts(QuizDef q, Map<String, Integer> counts) {
        return q.behaviors().stream().map(b -> new Count(b.key(), b.label(), counts.getOrDefault(b.key(), 0))).toList();
    }

    private static String encode(Map<String, Integer> counts) {
        return counts.entrySet().stream().map(e -> e.getKey() + ":" + e.getValue()).collect(Collectors.joining(","));
    }

    private static Map<String, Integer> decode(String text) {
        Map<String, Integer> map = new LinkedHashMap<>();
        for (String part : text.split(",")) {
            String[] kv = part.split(":");
            if (kv.length == 2) map.put(kv[0], Integer.parseInt(kv[1]));
        }
        return map;
    }
}
