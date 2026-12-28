package com.soulatlys.community;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/** 每日话题：四周一轮，每天一题，排在前面的总是今天的。 */
class TopicsTest {

    @Test
    void fourWeeksPassBeforeATopicComesBack() {
        var monday = LocalDate.of(2026, 12, 28);
        var round = IntStream.range(0, 28).mapToObj(n -> Topics.on(monday.plusDays(n)).code()).toList();
        assertThat(round).doesNotHaveDuplicates().hasSize(Topics.ALL.size());
        assertThat(Topics.on(monday.plusDays(28))).isEqualTo(Topics.on(monday));
        // 每一行从周一开始
        assertThat(Topics.ALL.indexOf(Topics.on(monday)) % 7).isZero();
        assertThat(Topics.recent(monday)).hasSize(7).doesNotHaveDuplicates().first().isEqualTo(round.getFirst());
    }

    @Test
    void codesFitTheColumnAndBelongToOpenBoards() {
        assertThat(Topics.ALL).allSatisfy(t -> {
            assertThat(t.code()).hasSizeLessThanOrEqualTo(16);
            assertThat(Boards.openBoard(t.board())).isPresent();
        });
    }
}
