package com.soulatlys.safety;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/safety")
public class SafetyController {

    public record CheckRequest(String text) {}

    public record CheckResponse(boolean crisis) {}

    public record Terms(List<String> terms) {}

    private final SafetyService safety;

    public SafetyController(SafetyService safety) {
        this.safety = safety;
    }

    /** 在设备上检查用的词表（不区分大小写，包含即命中） */
    @GetMapping("/terms")
    public Terms terms() {
        return new Terms(safety.terms());
    }

    /** 不保存文字，只返回是否需要显示求助资源 */
    @PostMapping("/check")
    public CheckResponse check(@RequestBody CheckRequest req) {
        return new CheckResponse(safety.crisis(req.text()));
    }
}
