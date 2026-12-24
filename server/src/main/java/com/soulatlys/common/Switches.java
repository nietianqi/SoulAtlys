package com.soulatlys.common;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 暂缓开放的功能，各自一个开关，默认都关。代码和数据库都留着，打开就能用。
 * 关着的时候接口返回 404、定时任务不跑；网页入口由构建变量 NEXT_PUBLIC_COMPANIONS、NEXT_PUBLIC_COMMUNITY_STATS、NEXT_PUBLIC_STUDY 隐藏，两边要一起改。
 * 已经留下的内容不受影响：陪伴者可以退出，适应报告的同意可以撤回。
 *
 * @param companions 暖心陪伴者：申请、培训、审核、领取帖子和提醒
 * @param communityStats 运营后台的社区指标
 * @param study 在日适应报告：征求同意和汇总
 */
@ConfigurationProperties(prefix = "app.switch")
public record Switches(boolean companions, boolean communityStats, boolean study) {

    public void requireCompanions() {
        require(companions);
    }

    public void requireCommunityStats() {
        require(communityStats);
    }

    public void requireStudy() {
        require(study);
    }

    private static void require(boolean on) {
        if (!on) throw ApiException.notFound("FEATURE_CLOSED", "暂未开放");
    }
}
