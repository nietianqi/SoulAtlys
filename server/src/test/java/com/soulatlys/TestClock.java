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
