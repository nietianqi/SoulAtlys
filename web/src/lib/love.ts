// 恋爱专题的分类和链接。不依赖 React，可以在 Node 里直接测试。内容在 content/love/。
import type { Scene } from "./matter";

export const LOVE_TOPICS = ["single", "crush", "almost", "dating", "silence", "breakup", "again", "marriage", "distance", "boundaries"] as const;
export type LoveTopic = (typeof LOVE_TOPICS)[number];

/** 依次是：处境、先分清看到的和猜的、可以说或可以做的一件事 */
export type LoveItem = readonly [question: string, look: string, act: string];
export type LoveTopics = Record<LoveTopic, { name: string; title: string; lead: string; items: LoveItem[] }>;

/** 想占卜时用问一件事的哪个场景、哪个牌阵 */
export const LOVE_LINKS: Record<LoveTopic, { scene: Scene; spread: string }> = {
  single: { scene: "UNSURE", spread: "SELF" },
  crush: { scene: "CRUSH", spread: "CRUSH" },
  almost: { scene: "CRUSH", spread: "CRUSH" },
  dating: { scene: "TOGETHER", spread: "LOVE" },
  silence: { scene: "CONFLICT", spread: "REPAIR" },
  breakup: { scene: "LETGO", spread: "SELF" },
  again: { scene: "LETGO", spread: "LOVE" },
  marriage: { scene: "TOGETHER", spread: "REPAIR" },
  distance: { scene: "TOGETHER", spread: "LOVE" },
  boundaries: { scene: "UNSURE", spread: "CHOICE" },
};

/**
 * 涉及控制、暴力、以死相逼、长期没有力气的情境（按顺序号），只给求助入口，不放占卜。
 * 调整 content/love/ 里的顺序时要一起改，四种语言的顺序一样。
 */
const SAFETY: Partial<Record<LoveTopic, number[]>> = { breakup: [10], boundaries: [2, 3, 5, 9, 10] };

export function needsHelp(topic: LoveTopic, index: number): boolean {
  return SAFETY[topic]?.includes(index) ?? false;
}

export function isLoveTopic(value: string): value is LoveTopic {
  return (LOVE_TOPICS as readonly string[]).includes(value);
}

/** 按别人会搜的问题写的开头：先给一句能用的话，再依次回答。写了这个的专题，网页标题和说明用 search 里的 */
export type LoveGuide = {
  search: { title: string; description: string };
  title: string;
  say: readonly [when: string, line: string];
  /** 正文是一段话，或者一个有顺序的清单 */
  sections: readonly (readonly [heading: string, body: string | readonly string[]])[];
};
export const LOVE_GUIDES = ["crush", "silence", "breakup", "again"] as const satisfies readonly LoveTopic[];
export type LoveGuides = { cases: string; topics: Record<(typeof LOVE_GUIDES)[number], LoveGuide> };
