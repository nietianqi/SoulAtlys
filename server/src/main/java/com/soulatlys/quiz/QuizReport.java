package com.soulatlys.quiz;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService.Reading;
import com.soulatlys.unlock.Unlocks;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * 测评深度报告（M4，收费）。基础结果仍然完整免费，这里只多做三件事：把每一题的回答归到各项下面，
 * 写出每一项的另一面和可以试的说法，再排成七天的练习。只用本人这次的回答，不和别人比较，不下诊断，也不按结果推荐服务。
 */
@Service
public class QuizReport {

    /** 一题和本人的选择 */
    public record Moment(String prompt, String choice) {}

    /**
     * 情境测评：gain、cost 说这种做法照顾到什么、什么时候会卡住，up 是选了它的场景。
     * 维度测评：high、low 说两端各自的长处和要留意的地方，up、down 是把分数推高、拉低最多的几题；mixed 表示高低都有，多半看场合。
     */
    public record Part(String key, String label, int count, Double score, String position, String level, String gain, String cost, String high, String low,
                       String step, List<Moment> up, List<Moment> down, boolean mixed) {}

    /** 七天各做什么：先认识这种做法，记一次真实的情境，试一种新的说法，看看心情，再试一种，重复最顺手的，最后回头看 */
    public static final List<String> KINDS = List.of("OBSERVE", "RECORD", "DO", "FEEL", "DO", "REPEAT", "REVIEW");

    /** kind 见 KINDS。text 是从结果里来的具体做法，OBSERVE、REPEAT 和 REVIEW 没有 */
    public record Day(int day, String kind, String label, String text) {}

    /**
     * shape 说这次回答的整体样子。情境测评：TIE 并列、STEADY 六成以上选同一种、TWO 两种差不多、MAIN 有一种更常用；
     * 维度测评：EVEN 都居中、ONE 一项突出、SEVERAL 几项突出。via、until 是怎么解锁的、看到什么时候。
     */
    public record Report(boolean sample, Long attemptId, String slug, String title, String version, String createdAt, String kind, String shape,
                         int total, List<String> top, List<Part> parts, List<Day> plan, String source, String via, String until) {}

    /** 领取七天计划要记住的：哪一次回答，用到哪一两项。维度测评的一项带档位，如 E.HIGH */
    public record Seed(long attemptId, List<String> parts) {}

    private final ContentService content;
    private final QuizService quizzes;
    private final Unlocks unlocks;
    private final AppProperties app;

    public QuizReport(ContentService content, QuizService quizzes, Unlocks unlocks, AppProperties app) {
        this.content = content;
        this.quizzes = quizzes;
        this.unlocks = unlocks;
        this.app = app;
    }

    public Report report(String slug, Long attempt, Viewer viewer, Lang lang) {
        requireOpen();
        var a = quizzes.pick(viewer, slug, attempt);
        QuizDef q = quiz(slug, lang);
        var access = unlocks.report(viewer.requireUser(), slug, a.getId());
        var answers = Arrays.stream(a.getAnswers().split(",")).map(Integer::valueOf).toList();
        return build(q, answers, lang, false, a.getId(), Times.iso(a.getCreatedAt()), access.via(), access.until());
    }

    public Report sample(String slug, Lang lang) {
        requireOpen();
        QuizDef q = quiz(slug, lang);
        if (!quizzes.open(slug, lang)) throw ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在或还没上线");
        var full = build(q, imagined(q), lang, true, null, null, null, null);
        return new Report(true, null, full.slug(), full.title(), full.version(), null, full.kind(), full.shape(), full.total(), full.top(),
                full.parts().subList(0, 1), full.plan().subList(0, 2), full.source(), null, null);
    }

    /** 只有看得到报告的人才能领取计划 */
    public Seed seed(String slug, Long attempt, Viewer viewer, Lang lang) {
        var r = report(slug, attempt, viewer, lang);
        return new Seed(r.attemptId(), r.parts().stream().limit(2).map(p -> p.level() == null ? p.key() : p.key() + "." + p.level()).toList());
    }

    private void requireOpen() {
        if (app.stage() < 4) throw ApiException.notFound("FEATURE_CLOSED", "暂未开放");
    }

    private QuizDef quiz(String slug, Lang lang) {
        return content.quiz(slug, lang).orElseThrow(() -> ApiException.notFound("QUIZ_NOT_FOUND", "测评不存在"));
    }

    private Report build(QuizDef q, List<Integer> answers, Lang lang, boolean sample, Long id, String at, String via, String until) {
        Map<String, Integer> counts = QuizService.count(q, answers);
        var readings = QuizService.readings(q, counts);
        // 最能说明这次回答的排在前面：次数多的、分数高的，或者离中间最远的
        var order = !q.scaled() || q.highest() ? readings : readings.stream()
                .sorted(Comparator.comparingDouble((Reading r) -> Math.abs((double) r.count() / q.items(r.key()) - 3)).reversed()).toList();
        return new Report(sample, id, q.slug(), q.title(), q.version(), at, QuizService.kind(q), shape(q, counts), q.questions().size(),
                QuizService.top(q, counts), order.stream().map(r -> part(q, r, answers, lang)).toList(),
                days(q.slug(), order.stream().limit(2).map(r -> q.scaled() ? r.key() + "." + q.level(r.key(), r.count()) : r.key()).toList(), lang), q.source(), via, until);
    }

    static String shape(QuizDef q, Map<String, Integer> counts) {
        if (q.scaled()) {
            long far = q.behaviors().stream().map(b -> q.level(b.key(), counts.get(b.key())))
                    .filter(l -> q.highest() ? "HIGH".equals(l) : !"MID".equals(l)).count();
            return far == 0 ? "EVEN" : far == 1 ? "ONE" : "SEVERAL";
        }
        var sorted = counts.values().stream().sorted(Comparator.reverseOrder()).toList();
        int first = sorted.get(0), second = sorted.size() > 1 ? sorted.get(1) : 0;
        if (first == second) return "TIE";
        if (first * 10 >= q.questions().size() * 6) return "STEADY";
        return first - second <= 2 ? "TWO" : "MAIN";
    }

    private Part part(QuizDef q, Reading r, List<Integer> answers, Lang lang) {
        var deep = content.deep(q.slug(), r.key(), lang);
        if (!q.scaled()) {
            List<Moment> chosen = new ArrayList<>();
            for (int i = 0; i < answers.size(); i++) {
                var o = q.questions().get(i).options().get(answers.get(i));
                if (o.behavior().equals(r.key())) chosen.add(new Moment(q.questions().get(i).prompt(), o.label()));
            }
            return new Part(r.key(), r.label(), r.count(), null, null, null, deep.gain(), deep.cost(), null, null, deep.step(), chosen, List.of(), false);
        }
        // 反向题已经换算过，points 越大越偏向高的一端
        record Pull(Moment moment, int points) {}
        List<Pull> pulls = new ArrayList<>();
        for (int i = 0; i < answers.size(); i++) {
            var question = q.questions().get(i);
            if (!r.key().equals(question.behavior())) continue;
            var o = question.options().get(answers.get(i));
            pulls.add(new Pull(new Moment(question.prompt(), o.label()), o.value()));
        }
        var high = pulls.stream().filter(p -> p.points() >= 4).sorted(Comparator.comparingInt(Pull::points).reversed()).toList();
        var low = pulls.stream().filter(p -> p.points() <= 2).sorted(Comparator.comparingInt(Pull::points)).toList();
        return new Part(r.key(), r.label(), r.count(), r.score(), r.position(), q.level(r.key(), r.count()), null, null, deep.high(), deep.low(), deep.step(),
                high.stream().limit(3).map(Pull::moment).toList(), low.stream().limit(3).map(Pull::moment).toList(), high.size() >= 2 && low.size() >= 2);
    }

    /** 七天的具体内容，只看排在最前面的两项。题目更新后某一项不在了，那几天只留一般的说法 */
    public List<Day> days(String slug, List<String> parts, Lang lang) {
        var q = content.quiz(slug, lang);
        var found = parts.stream().limit(2).map(p -> {
            String key = p.split("\\.")[0];
            var behavior = q.flatMap(x -> x.behaviors().stream().filter(b -> b.key().equals(key)).findFirst());
            var text = q.map(x -> x.results().get(p));
            return behavior.isEmpty() || text.isEmpty() ? new String[3]
                    : new String[] {behavior.get().label(), text.get().tip(), content.deep(slug, key, lang).step()};
        }).toList();
        String[] first = found.get(0), second = found.size() > 1 ? found.get(1) : first;
        return List.of(new Day(1, "OBSERVE", first[0], null), new Day(2, "RECORD", first[0], first[1]), new Day(3, "DO", first[0], first[2]),
                new Day(4, "FEEL", second[0], second[1]), new Day(5, "DO", second[0], second[2]), new Day(6, "REPEAT", null, null), new Day(7, "REVIEW", null, null));
    }

    /** 样例用的虚构回答：第一项明显，其余有高有低 */
    private static List<Integer> imagined(QuizDef q) {
        var keys = q.behaviors().stream().map(b -> b.key()).toList();
        List<Integer> answers = new ArrayList<>();
        for (int i = 0; i < q.questions().size(); i++) {
            var question = q.questions().get(i);
            int at = 0;
            if (q.scaled()) {
                int want = i % 7 == 6 ? 2 : keys.indexOf(question.behavior()) == 0 ? 5 : 2 + i % 3;
                for (int k = 0; k < question.options().size(); k++) if (question.options().get(k).value() == want) at = k;
            } else {
                String want = keys.get(i % 5 < 3 ? 0 : (i % 5 - 2) % keys.size());
                for (int k = 0; k < question.options().size(); k++) if (question.options().get(k).behavior().equals(want)) at = k;
            }
            answers.add(at);
        }
        return answers;
    }
}
