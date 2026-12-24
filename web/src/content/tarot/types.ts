/**
 * 一张牌单独成页时补写的内容：一句话回答、正位、逆位、感情（单恋、交往中、分开以后）、工作学习。
 * 牌名、关键词、画面、要留意的地方、四个主题各一句和小行动用后端的 tarot.json（见 cards.ts），这里不重复。
 * 写法：只说这张牌在提醒什么，不预言结果，不替对方说心意，不写“注定”“凶”这类词。
 */
export type CardText = [lead: string, upright: string, reversed: string, love: string, work: string];

/** 想知道对方怎么想时：可以观察对方的什么，以及一句能问出口的话。牌不能读心，不写“对方喜欢你”这类话 */
export type Feelings = Record<string, [look: string, ask: string]>;
