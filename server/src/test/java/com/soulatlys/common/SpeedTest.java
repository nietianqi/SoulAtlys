package com.soulatlys.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SpeedTest {

    @Test
    void percentilesLookAtTheLast500RequestsOnly() {
        var speed = new Speed();
        speed.add("GET /old", 900);
        for (int i = 1; i <= 100; i++) speed.add("GET /a", i);
        for (int i = 0; i < 700; i++) speed.add("GET /b", i < 200 ? 800 : 5);

        var a = speed.slowest(10).stream().filter(r -> r.route().equals("GET /a")).findFirst().orElseThrow();
        assertThat(a).isEqualTo(new Speed.Route("GET /a", 100, 50, 95, 99, 100));
        // 最早的 200 次慢请求已经不在最近 500 次里
        var b = speed.slowest(10).stream().filter(r -> r.route().equals("GET /b")).findFirst().orElseThrow();
        assertThat(b).isEqualTo(new Speed.Route("GET /b", 700, 5, 5, 5, 5));
        assertThat(speed.slowest(1)).singleElement().satisfies(r -> assertThat(r.route()).isEqualTo("GET /old"));
    }
}
