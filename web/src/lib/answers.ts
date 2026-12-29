// 整页回答一个常被搜索的问题：塔罗怎么提问、怎么安慰人、怎么放下一个人、睡不着胡思乱想、心情低落。不依赖 React，可以在 Node 里直接测试。正文在 content/answers/。
import type { Scene } from "./matter";
import type { SOURCES } from "./practice";

export type AnswerGroup = readonly [name: string, items: readonly string[]];
export type AnswerSection = {
  heading: string;
  body?: string;
  /** 有顺序的步骤 */
  list?: readonly string[];
  /** 不太合适的说法，和可以换成的说法 */
  swap?: { from: string; to: string; pairs: readonly (readonly [string, string])[] };
  groups?: readonly AnswerGroup[];
};
export type Answer = {
  /** 面包屑和站内链接用的短名称 */
  name: string;
  search: { title: string; description: string };
  title: string;
  /** 第一句直接回答，不铺垫 */
  lead: string;
  say: readonly [when: string, line: string];
  sections: readonly AnswerSection[];
  faq: readonly (readonly [question: string, answer: string])[];
};

type Setup = {
  back: string;
  /** 看完接着看的页面，没开放的不显示 */
  next: readonly string[];
  /** 和正文里的分组一一对应：点问题时去“问一件事”的哪个场景，组末尾链到哪一页 */
  groups: readonly { scene?: Scene; to?: string }[];
  /** 标题里写了多少条，就要真的有多少条；没有写数字的标题不填 */
  count?: number;
  /** 这一节后面放求助入口，从 0 数起 */
  help?: number;
  /** 看完可以去测评区看看自己的倾向 */
  quiz?: boolean;
  /** 讲怎么找人说的页面，底部放社区和倾诉的入口。求助入口要在它们前面 */
  people?: boolean;
  /** 讲健康的页面写明依据，放在最下面 */
  sources?: readonly (keyof typeof SOURCES)[];
};

export const ANSWERS = {
  "/tarot/questions": {
    back: "/tarot/guide",
    next: ["/tarot/daily", "/tarot/guide", "/love"],
    groups: [
      { scene: "UNSURE", to: "/love/single" },
      { scene: "CRUSH", to: "/love/crush" },
      { scene: "TOGETHER", to: "/love/dating" },
      { scene: "CONFLICT", to: "/love/silence" },
      { scene: "LETGO", to: "/love/breakup" },
      { scene: "JOB", to: "/tarot/spreads/career" },
      { scene: "STUDY", to: "/tarot/spreads/now" },
      { scene: "UNSURE", to: "/tarot/spreads/money" },
      { scene: "PEOPLE", to: "/tarot/spreads/repair" },
      { scene: "UNSURE", to: "/tarot/spreads/year" },
    ],
    count: 100,
  },
  "/comfort": {
    back: "/explore",
    next: ["/love/breakup", "/love/silence", "/japan/lonely"],
    groups: [{}, { to: "/love/breakup" }, {}, {}, {}, {}, {}, {}],
    count: 32,
    help: 6,
    people: true,
  },
  "/letting-go": {
    back: "/library",
    next: ["/love/breakup", "/love/again", "/overthinking"],
    groups: [],
    help: 6,
  },
  "/attachment-styles": {
    back: "/library",
    next: ["/love/boundaries", "/love/silence", "/letting-go"],
    groups: [],
    quiz: true,
  },
  "/overthinking": {
    back: "/library",
    next: ["/practice/cognitive-shuffle", "/practice/worry-time", "/feelings"],
    groups: [],
    count: 6,
    help: 5,
  },
  "/someone-to-talk-to": {
    back: "/library",
    next: ["/practice", "/comfort", "/japan/lonely"],
    groups: [{}, {}, {}],
    count: 12,
    help: 0,
    people: true,
  },
  "/feeling-down": {
    back: "/library",
    next: ["/feelings", "/practice", "/someone-to-talk-to"],
    groups: [],
    help: 6,
    sources: ["nhsLow", "nhsMood", "nimh"],
  },
} as const satisfies Record<string, Setup>;
export type AnswerPath = keyof typeof ANSWERS;
export type Answers = Record<AnswerPath, Answer>;
/** 情绪和心事的五页，正文在 content/answers/feelings/ */
export type FeelingAnswers = Omit<Answers, "/tarot/questions" | "/comfort">;

export const isAnswer = (path: string): path is AnswerPath => Object.hasOwn(ANSWERS, path);
