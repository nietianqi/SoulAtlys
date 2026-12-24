package com.soulatlys.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

/**
 * 每个接口最近 500 次请求用了多久，给运营后台看。只记接口的样子（如 GET /api/community/posts/{id}），
 * 不记编号、参数和是谁。放在内存里，重启后重新算。
 */
@Component
public class Speed implements HandlerInterceptor {

    static final int KEEP = 500;
    static final long SLOW_MS = 1000;

    private static final Logger log = LoggerFactory.getLogger(Speed.class);
    private static final String START = Speed.class.getName();

    /** 单位毫秒。count 是启动以来的次数，其余只看最近 500 次 */
    public record Route(String route, long count, long p50, long p95, long p99, long slowest) {}

    private static final class Recent {
        private final long[] ms = new long[KEEP];
        private long count;

        synchronized void add(long value) {
            ms[(int) (count++ % KEEP)] = value;
        }

        synchronized Route route(String name) {
            long[] sorted = Arrays.copyOf(ms, (int) Math.min(count, KEEP));
            Arrays.sort(sorted);
            return new Route(name, count, at(sorted, 50), at(sorted, 95), at(sorted, 99), sorted[sorted.length - 1]);
        }

        private static long at(long[] sorted, int percent) {
            return sorted[(int) Math.ceil(sorted.length * percent / 100.0) - 1];
        }
    }

    private final Map<String, Recent> routes = new ConcurrentHashMap<>();

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (request.getAttribute(START) == null) request.setAttribute(START, System.nanoTime());
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        if (!(handler instanceof HandlerMethod) || !(request.getAttribute(START) instanceof Long start)
                || !(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE) instanceof String pattern)) return;
        add(request.getMethod() + " " + pattern, (System.nanoTime() - start) / 1_000_000);
    }

    void add(String route, long ms) {
        // 第一次写入也要先记录样本再发布，避免同时读取时对空数组计算分位数。
        routes.compute(route, (key, recent) -> {
            if (recent == null) recent = new Recent();
            recent.add(ms);
            return recent;
        });
        if (ms >= SLOW_MS) log.warn("慢请求 {}，{} 毫秒", route, ms);
    }

    /** 最慢的排前面 */
    public List<Route> slowest(int limit) {
        return routes.entrySet().stream().map(e -> e.getValue().route(e.getKey()))
                .sorted(Comparator.comparingLong(Route::p95).reversed().thenComparing(Route::route)).limit(limit).toList();
    }
}
