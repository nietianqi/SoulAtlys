package com.soulatlys.safety;

import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * 危机词提示（PRD F13）。这只是最基础的兜底：命中时前端显示求助资源，不做诊断、不阻止保存。
 * 私密心事命中时不通知任何人；会谈和社区里命中时，另由各自的危机提醒通知值班客服。
 * 词表需由心理专业人员复核并定期更新。
 */
@Service
public class SafetyService {

    private static final List<String> KEYWORDS = List.of(
            // 简体中文
            "自杀", "不想活", "想死", "轻生", "结束生命", "活不下去", "割腕", "跳楼",
            // 日本語
            "死にたい", "自殺", "消えたい", "生きていたくない", "リストカット",
            // English
            "suicide", "kill myself", "end my life", "want to die", "self-harm", "self harm",
            // 한국어
            "자살", "죽고 싶", "살기 싫", "자해");

    /** 词表本身不保密。命运转盘的选项不上传（PRD F13），由前端用这份词表在设备上检查 */
    public List<String> terms() {
        return KEYWORDS;
    }

    public boolean crisis(String text) {
        if (text == null || text.isBlank()) return false;
        String t = text.toLowerCase(Locale.ROOT);
        return KEYWORDS.stream().anyMatch(t::contains);
    }
}
