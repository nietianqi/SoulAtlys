// 78 张牌和 12 种牌阵的公开网址。不依赖 React，可以在 Node 里直接测试。
import type { SpreadGroup } from "./spread.ts";

const MAJORS = [
  "fool", "magician", "high-priestess", "empress", "emperor", "hierophant", "lovers", "chariot", "strength", "hermit", "wheel",
  "justice", "hanged-man", "death", "temperance", "devil", "tower", "star", "moon", "sun", "judgement", "world",
] as const;
const SUITS = ["wands", "cups", "swords", "pentacles"] as const;
const RANKS = ["ace", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "page", "knight", "queen", "king"] as const;

/** 和牌的 number 顺序一致：先 22 张大牌，再权杖、圣杯、宝剑、星币 */
export const CARD_CODES: readonly string[] = [...MAJORS, ...SUITS.flatMap((suit) => RANKS.map((rank) => `${suit}-${rank}`))];

export const cardPath = (code: string) => `/tarot/cards/${code}`;

/** 年度牌：把年份的数字加起来，超过 21 就再加一次，对应那个编号的大牌 */
export function yearCard(year: number): number {
  let n = year;
  do n = [...String(n)].reduce((sum, digit) => sum + Number(digit), 0); while (n > 21);
  return n;
}

/** 0 是大牌，1 到 4 依次是权杖、圣杯、宝剑、星币 */
export const suitOf = (number: number) => (number < 22 ? 0 : 1 + Math.floor((number - 22) / 14));

/** 大牌的相关牌：意思相近、相反，或者常被放在一起比较的 */
const NEAR: Record<(typeof MAJORS)[number], readonly [string, string, string]> = {
  fool: ["world", "wands-page", "magician"],
  magician: ["high-priestess", "fool", "wands-ace"],
  "high-priestess": ["moon", "hermit", "magician"],
  empress: ["emperor", "pentacles-queen", "cups-ten"],
  emperor: ["empress", "justice", "swords-king"],
  hierophant: ["high-priestess", "hermit", "pentacles-page"],
  lovers: ["cups-two", "devil", "justice"],
  chariot: ["strength", "wands-knight", "wands-six"],
  strength: ["chariot", "temperance", "wands-seven"],
  hermit: ["swords-four", "cups-eight", "high-priestess"],
  wheel: ["world", "tower", "pentacles-two"],
  justice: ["swords-king", "judgement", "swords-two"],
  "hanged-man": ["swords-eight", "pentacles-seven", "death"],
  death: ["swords-ten", "tower", "cups-eight"],
  temperance: ["strength", "pentacles-two", "star"],
  devil: ["lovers", "swords-eight", "pentacles-four"],
  tower: ["death", "star", "swords-five"],
  star: ["sun", "cups-nine", "tower"],
  moon: ["high-priestess", "sun", "swords-nine"],
  sun: ["star", "moon", "cups-three"],
  judgement: ["death", "justice", "cups-six"],
  world: ["fool", "wheel", "wands-four"],
};

/** 小牌的相关牌：另外三个牌组里同一个数字的牌，合起来看能看出数字的共同点 */
export function related(code: string): readonly string[] {
  if (code in NEAR) return NEAR[code as (typeof MAJORS)[number]];
  const [suit, rank] = code.split("-");
  return SUITS.filter((s) => s !== suit).map((s) => `${s}-${rank}`);
}

/** 顺序和分类与后端的 Spread 一致。size 是抽几张 */
export const SPREADS: readonly { code: string; group: SpreadGroup; size: number }[] = [
  { code: "NOW", group: "DAILY", size: 3 },
  { code: "TIME", group: "DAILY", size: 3 },
  { code: "WEEK", group: "DAILY", size: 7 },
  { code: "YEAR", group: "DAILY", size: 12 },
  { code: "LOVE", group: "LOVE", size: 3 },
  { code: "CRUSH", group: "LOVE", size: 5 },
  { code: "REPAIR", group: "LOVE", size: 5 },
  { code: "CHOICE", group: "LIFE", size: 5 },
  { code: "CAREER", group: "LIFE", size: 5 },
  { code: "MONEY", group: "LIFE", size: 3 },
  { code: "SELF", group: "SELF", size: 6 },
  { code: "CELTIC", group: "SELF", size: 10 },
];

/** 牌阵的说明页，任何人都能看；真正抽牌在 /tarot/spread/编号 */
export const spreadGuide = (code: string) => `/tarot/spreads/${code.toLowerCase()}`;
