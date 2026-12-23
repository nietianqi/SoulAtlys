package com.soulatlys.content;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.soulatlys.content.Content.Question;
import com.soulatlys.content.Content.QuizDef;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 测评不限制题目数量，只要求每套、每个维度都有题 */
class QuestionCountTest {

    private final ContentService content = new ContentService();

    @Test
    void scenarioQuizzesAcceptAnyNumberOfQuestions() {
        var q = content.quiz("intimacy", Lang.ZH_HANS).orElseThrow();
        for (int n : List.of(1, 6, 11, 200)) assertThatCode(() -> check(q, repeat(q.questions(), n))).as(n + " 题").doesNotThrowAnyException();
        assertThatThrownBy(() -> check(q, List.of())).hasMessageContaining("至少要有 1 题");
    }

    @Test
    void scaleQuizzesAcceptAnyNumberPerDimension() {
        var q = content.quiz("attachment", Lang.ZH_HANS).orElseThrow();
        var worry = q.questions().stream().filter(x -> x.behavior().equals("WORRY")).toList();
        var distance = q.questions().stream().filter(x -> x.behavior().equals("DISTANCE")).toList();
        var uneven = new ArrayList<>(repeat(worry, 150));
        uneven.addAll(distance);
        assertThatCode(() -> check(q, uneven)).doesNotThrowAnyException();
        assertThatThrownBy(() -> check(q, worry)).hasMessageContaining("这个维度没有题目：DISTANCE");
    }

    private static List<Question> repeat(List<Question> from, int n) {
        List<Question> list = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            var x = from.get(i % from.size());
            list.add(new Question("q" + (i + 1), x.prompt(), x.options(), x.behavior(), x.reverse()));
        }
        return list;
    }

    private static void check(QuizDef q, List<Question> questions) {
        ContentService.validateQuizzes("test", List.of(with(q, questions)));
    }

    private static QuizDef with(QuizDef q, List<Question> questions) {
        return new QuizDef(q.slug(), q.title(), q.direction(), q.area(), q.topic(), q.minutes(), q.version(), q.glyph(), q.open(), q.intro(),
                q.reviewer(), q.behaviors(), questions, q.results(), q.tie(), q.scale(), q.balanced(), q.source(), q.focus(), q.adds());
    }
}
