// 开放阶段（BRD B11）：M1 占卜、测评与记录；M2 倾诉与咨询；M3 问答社区；M4 会员与报告。
// 用环境变量 NEXT_PUBLIC_STAGE 控制入口是否显示，默认 M1。
const raw = process.env.NEXT_PUBLIC_STAGE ?? "M1";
export const stage = Number.parseInt(raw.replace(/\D/g, ""), 10) || 1;

export const features = {
  readerPilot: process.env.NEXT_PUBLIC_READER_PILOT === "true" || process.env.NODE_ENV === "development",
  services: stage >= 2, // 找人倾诉、找咨询、我的预约
  divinationBatch2: stage >= 2, // 第二批占卜（PRD F04“M2 之后”）：今日一签、星座配对
  community: stage >= 3, // 社区、分享到社区
  membership: stage >= 4, // 会员、塔罗牌阵、报告
  // 暂缓开放，各自一个开关，默认都关。要和后端的 app.switch.* 一起打开（后端 common/Switches.java）
  companions: process.env.NEXT_PUBLIC_COMPANIONS === "true", // 暖心陪伴者：申请、培训、领取帖子
  communityStats: process.env.NEXT_PUBLIC_COMMUNITY_STATS === "true", // 运营后台的社区指标
  study: process.env.NEXT_PUBLIC_STUDY === "true", // 在日适应报告：结果页征求同意、运营后台汇总
};
