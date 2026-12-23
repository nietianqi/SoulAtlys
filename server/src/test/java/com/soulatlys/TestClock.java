package com.soulatlys;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** 可以冻结和拨动的时钟。默认跟随真实时间；freeze() 后时间停住，advance() 向前拨。 */
public class TestClock extends Clock {

    private final ZoneId zone;
    private final State state;

    private static final class State {
        volatile Instant fixed;
        volatile Duration offset = Duration.ZERO;
    }

    public TestClock() {
        this(ZoneOffset.UTC, new State());
    }

    private TestClock(ZoneId zone, State state) {
        this.zone = zone;
        this.state = state;
    }

    public void freeze() {
        state.fixed = instant().truncatedTo(ChronoUnit.SECONDS);
    }

    /** 停在接下来的东京正午。会往后拨几十分钟、又按天计数的测试用它，免得半夜运行时跨过零点 */
    public void freezeAtNoon() {
        var now = instant().atZone(ZoneId.of("Asia/Tokyo"));
        var noon = now.truncatedTo(ChronoUnit.DAYS).withHour(12);
        state.fixed = (noon.isBefore(now) ? noon.plusDays(1) : noon).toInstant();
    }

    public void advance(Duration d) {
        if (state.fixed != null) state.fixed = state.fixed.plus(d);
        else state.offset = state.offset.plus(d);
    }

    public void reset() {
        state.fixed = null;
        state.offset = Duration.ZERO;
    }

    @Override
    public Instant instant() {
        return state.fixed != null ? state.fixed : Instant.now().plus(state.offset);
    }

    @Override
    public ZoneId getZone() {
        return zone;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return new TestClock(zone, state);
    }

    @TestConfiguration
    public static class Config {
        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock();
        }
    }
}
