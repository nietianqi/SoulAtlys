package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.talk.ServiceRules;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Message;
import com.soulatlys.talk.ServiceRules.Party;
import com.soulatlys.talk.ServiceRules.Span;
import com.soulatlys.talk.ServiceRules.Window;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 倾诉与咨询的计算规则，逐条对照 PRD F10、F11 的示例和验收用例。 */
class TalkRulesTest {

    private static final LocalDateTime START = LocalDateTime.of(2026, 12, 20, 12, 0);

    private static Span min(double from, double to) {
        long s = START.toEpochSecond(ZoneOffset.UTC);
        return new Span(s + Math.round(from * 60), s + Math.round(to * 60));
    }

    private static LocalDateTime at(double minutes) {
        return START.plusSeconds(Math.round(minutes * 60));
    }

    @Test
    void refundIsUnservedShareRoundedUp() {
        assertThat(ServiceRules.shortfallRefund(5500, 20, 50)).isEqualTo(3300); // F10 中断退款示例
        assertThat(ServiceRules.shortfallRefund(2000, 10, 25)).isEqualTo(1200);
        assertThat(ServiceRules.shortfallRefund(5500, 42, 50)).isEqualTo(880);  // T10-4
        assertThat(ServiceRules.shortfallRefund(2000, 19, 25)).isEqualTo(480);  // T10-9
        assertThat(ServiceRules.shortfallRefund(5500, 50, 50)).isZero();
        assertThat(ServiceRules.shortfallRefund(5500, 0, 50)).isEqualTo(5500);
        assertThat(ServiceRules.shortfallRefund(2000, 1, 25)).isEqualTo(1920);
        assertThat(ServiceRules.shortfallRefund(5500, 49, 50)).isEqualTo(110);
    }

    @Test
    void settlementSplitsTheNetAmountRoundingDownForProviders() {
        assertThat(ServiceRules.split(Kind.COUNSELOR, 5500, 0)).isEqualTo(new ServiceRules.Split(5500, 4400, 1100)); // T11-1
        assertThat(ServiceRules.split(Kind.COUNSELOR, 5500, 3300)).isEqualTo(new ServiceRules.Split(2200, 1760, 440)); // T11-2
        assertThat(ServiceRules.split(Kind.LISTENER, 2000, 0)).isEqualTo(new ServiceRules.Split(2000, 1400, 600)); // T11-5
        assertThat(ServiceRules.split(Kind.LISTENER, 2000, 1200)).isEqualTo(new ServiceRules.Split(800, 560, 240));
        assertThat(ServiceRules.split(Kind.LISTENER, 2000, 480)).isEqualTo(new ServiceRules.Split(1520, 1064, 456));
        assertThat(ServiceRules.split(Kind.COUNSELOR, 5500, 5500)).isEqualTo(new ServiceRules.Split(0, 0, 0));
    }

    @Test
    void exactly24HoursBeforeIsStillEarly() {
        assertThat(ServiceRules.window(START.minusHours(24), START)).isEqualTo(Window.EARLY);        // T10-1
        assertThat(ServiceRules.window(START.minusHours(24).plusSeconds(1), START)).isEqualTo(Window.LATE);
        assertThat(ServiceRules.window(START.minusMinutes(23 * 60 + 59), START)).isEqualTo(Window.LATE);
        assertThat(ServiceRules.window(START, START)).isEqualTo(Window.STARTED);
        assertThat(ServiceRules.canCancel(Window.EARLY, true)).isTrue();
        assertThat(ServiceRules.canCancel(Window.LATE, true)).isFalse();
        assertThat(ServiceRules.canCancel(Window.LATE, false)).isTrue();   // T10-6：无档可选全退
        assertThat(ServiceRules.canReschedule(Window.LATE, 0)).isTrue();
        assertThat(ServiceRules.canReschedule(Window.LATE, 1)).isFalse();
        assertThat(ServiceRules.canReschedule(Window.EARLY, 5)).isTrue();
    }

    @Test
    void lateJoiningUserGetsServedMinutesOnly() {
        // T10-4：咨询用户迟到 8 分钟，按原计划结束，有效 42 分钟
        int m = ServiceRules.effectiveMinutes(List.of(min(8, 55)), List.of(min(-5, 50)), List.of(), START, at(50), 50);
        assertThat(m).isEqualTo(42);
    }

    @Test
    void textSessionExcludesSlowFirstReplyAndLongWaits() {
        // T10-9：倾听师第 6 分钟才首次回复，之后正常进行到第 25 分钟
        var messages = List.of(
                new Message(Party.USER, at(0.5)),
                new Message(Party.PROVIDER, at(6)),
                new Message(Party.USER, at(8)),
                new Message(Party.PROVIDER, at(9)),
                new Message(Party.USER, at(20)),
                new Message(Party.PROVIDER, at(21)));
        var waits = ServiceRules.textWaits(messages, START, at(25));
        assertThat(waits).containsExactly(min(0, 6));
        int m = ServiceRules.effectiveMinutes(List.of(min(0, 25)), List.of(min(0, 25)), waits, START, at(25), 25);
        assertThat(m).isEqualTo(19);
        assertThat(ServiceRules.shortfallRefund(2000, m, 25)).isEqualTo(480);

        // 用户消息超过 5 分钟没有回复：从这条消息到下一次回复不计
        var gap = ServiceRules.textWaits(List.of(
                new Message(Party.PROVIDER, at(1)),
                new Message(Party.USER, at(5)),
                new Message(Party.USER, at(7)),
                new Message(Party.PROVIDER, at(12))), START, at(25));
        assertThat(gap).containsExactly(min(5, 12));
        // 一直没有回复：整段不计
        assertThat(ServiceRules.textWaits(List.of(new Message(Party.USER, at(1))), START, at(25))).containsExactly(min(0, 25));
    }

    @Test
    void onlyTimeBothPartiesAreOnlineInsideTheSlotCounts() {
        // 断线重连：用户 0–10、12–25；服务者全程在。等候区（开始前）不计
        int m = ServiceRules.effectiveMinutes(List.of(min(-8, 10), min(12, 30)), List.of(min(-3, 25)), List.of(), START, at(25), 25);
        assertThat(m).isEqualTo(23);
        // 不超过标准时长
        assertThat(ServiceRules.effectiveMinutes(List.of(min(-10, 70)), List.of(min(-10, 70)), List.of(), START, at(50), 50)).isEqualTo(50);
    }
}
