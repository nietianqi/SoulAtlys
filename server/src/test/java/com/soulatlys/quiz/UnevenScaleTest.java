package com.soulatlys.quiz;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.content.Content.Question;
import com.soulatlys.content.Content.QuizDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** 各维度题数不同时比平均分：题多的维度不会因为总分大就被当成最突出 */
class UnevenScaleTest {

    private final ContentService content = new ContentService();

    @Test
    void comparesAveragesInsteadOfTotals() {
        QuizDef both = sized("attachment", Map.of("WORRY", 10, "DISTANCE", 3));
        // 平均 4.0 对 5.0：总分 40 比 15 大，突出的仍是平均分离中点更远的一项
        assertThat(QuizService.top(both, Map.of("WORRY", 40, "DISTANCE", 15))).containsExactly("DISTANCE");
        // 平均都是 4.0，算并列
        assertThat(QuizService.top(both, Map.of("WORRY", 40, "DISTANCE", 12))).containsExactly("WORRY", "DISTANCE");

        QuizDef high = sized("procrastination", Map.of("FEAR", 9, "BORED", 2, "VAGUE", 7, "TIRED", 4));
        assertThat(QuizService.top(high, Map.of("FEAR", 36, "BORED", 9, "VAGUE", 14, "TIRED", 8))).containsExactly("BORED");
        assertThat(QuizService.top(high, Map.of("FEAR", 36, "BORED", 8, "VAGUE", 28, "TIRED", 8))).containsExactly("FEAR", "BORED", "VAGUE");
    }

    private QuizDef sized(String slug, Map<String, Integer> sizes) {
        var q = content.quiz(slug, Lang.ZH_HANS).orElseThrow();
        List<Question> list = new ArrayList<>();
        sizes.forEach((key, n) -> {
            var own = q.questions().stream().filter(x -> x.behavior().equals(key)).toList();
            for (int i = 0; i < n; i++) list.add(own.get(i % own.size()));
        });
        return new QuizDef(q.slug(), q.title(), q.direction(), q.area(), q.topic(), q.minutes(), q.version(), q.glyph(), q.open(), q.intro(),
                q.reviewer(), q.behaviors(), list, q.results(), q.tie(), q.scale(), q.balanced(), q.source(), q.focus(), q.adds());
    }
}
