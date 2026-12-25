// 有说明文字的工具页，以及看完说明可以接着看的页面。不依赖 React，可以在 Node 里直接测试。正文在 content/tools/。
export const TOOL_LINKS = {
  "/tarot/daily": ["/tarot/questions", "/tarot/guide", "/lenormand", "/love"],
  "/lot": ["/tarot/daily", "/match", "/astro-dice"],
  "/numerology": ["/zodiac", "/match", "/tarot/daily"],
  "/match": ["/chart", "/zodiac", "/love", "/sky"],
  "/chart": ["/zodiac", "/match", "/sky", "/astro-dice"],
  "/wheel": ["/astro-dice", "/tarot/daily", "/lot"],
  "/astro-dice": ["/zodiac", "/sky", "/tarot/daily"],
  "/lenormand": ["/tarot/guide", "/tarot/daily", "/astro-dice"],
  "/answer-book": ["/wheel", "/lot", "/tarot/daily"],
} as const satisfies Record<string, readonly string[]>;
export type ToolPath = keyof typeof TOOL_LINKS;

export type ToolGuide = {
  title: string;
  /** 第一句直接回答，不铺垫 */
  lead: string;
  parts: readonly (readonly [heading: string, body: string])[];
  /** 对照表或一览的标题和一句说明，内容来自内容库 */
  list?: readonly [title: string, lead: string];
  faq: readonly (readonly [question: string, answer: string])[];
};
export type ToolGuides = {
  faq: string;
  more: string;
  pages: Record<ToolPath, ToolGuide>;
};

/** 生命灵数的两个例子，算式由 lib/divination.ts 算出来，填进正文的 {a} 和 {b} */
export const NUMBER_EXAMPLES = [[1992, 8, 14], [1978, 1, 3]] as const;
