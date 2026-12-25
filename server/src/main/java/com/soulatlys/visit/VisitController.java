package com.soulatlys.visit;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 网页报一次来访、用了工具或注册。不接设备编号和登录状态，浏览器类型只用来排除爬虫，不保存 */
@RestController
@RequestMapping("/api/visits")
public class VisitController {

    private final VisitCounts counts;

    public VisitController(VisitCounts counts) {
        this.counts = counts;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@RequestBody VisitCounts.Visit visit, @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String agent) {
        counts.add(visit, agent);
    }
}
