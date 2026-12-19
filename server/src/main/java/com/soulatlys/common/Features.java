package com.soulatlys.common;

import com.soulatlys.config.AppConfig.AppProperties;
import org.springframework.stereotype.Component;

/** 开放阶段（BRD B11）。未开放的功能直接访问接口也返回 404，入口由前端按同一阶段隐藏。 */
@Component
public class Features {

    private final int stage;

    public Features(AppProperties props) {
        this.stage = props.stage();
    }

    public void requireServices() {
        if (stage < 2) throw ApiException.notFound("FEATURE_CLOSED", "暂未开放");
    }

    /** 第二批占卜（今日一签、星座配对）按 PRD F04 在 M2 之后开放 */
    public void requireDivinationBatch2() {
        if (stage < 2) throw ApiException.notFound("FEATURE_CLOSED", "暂未开放");
    }

    public void requireCommunity() {
        if (stage < 3) throw ApiException.notFound("FEATURE_CLOSED", "暂未开放");
    }
}
