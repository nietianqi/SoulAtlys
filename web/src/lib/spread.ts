// 塔罗牌阵用到的数据和判断（服务端见 SpreadService）。不依赖 React，可以在 Node 里直接测试。
import type { TarotCard } from "./types";

export type SpreadGroup = "DAILY" | "LOVE" | "LIFE" | "SELF";
export type SpreadPeriod = "DAY" | "WEEK" | "YEAR";
export const SPREAD_GROUPS: SpreadGroup[] = ["DAILY", "LOVE", "LIFE", "SELF"];
/** 别的页面带着问题过来时，放在 scratch 里的名字 */
export const SPREAD_QUESTION = "spreadQuestion";
export const SPANS = [7, 30, 90, 365] as const;

/** id 是这个周期里已经抽过的那一副；used 表示抽过了但记录已经删掉 */
export type SpreadBrief = { code: string; group: SpreadGroup; period: SpreadPeriod; size: number; title: string; lead: string; id: number | null; used?: boolean };

/** kind 说明 text 取自牌的哪一段；逆位时 text 是要留意的地方，turn 是可以转回来的方向 */
export type SpreadPlace = {
  name: string; ask: string; card: TarotCard; reversed: boolean;
  kind: "LOVE" | "PEOPLE" | "WORK" | "SELF" | "MEANING" | "WATCH" | "ACT"; text: string; turn: string | null;
};

/** next 只在“抽过了但记录已经删掉”时有，是可以再抽的那一天 */
export type SpreadView = {
  id: number | null; code: string; title: string; lead: string; period: SpreadPeriod; start: string; end: string; sample: boolean; eligible: boolean; next?: string | null;
  deck: "FULL" | "MAJOR"; reversals: boolean; question: string | null; createdAt: string | null; places: SpreadPlace[]; combo: string[]; close: string;
};

export type PastSpread = {
  id: number; code: string; title: string; start: string; createdAt: string; question: string | null;
  cards: { number: number; name: string; reversed: boolean }[];
};

export type SpreadArchive = {
  days: number; cards: number; top: { number: number; name: string; keyword: string; times: number }[];
  suits: Record<string, number>; topics: Record<string, number>;
};

export const spreadPath = (code: string) => `/tarot/spread/${code.toLowerCase()}`;

const plain = (text: string) => text.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");

/** 两句话说的是不是差不多的事：去掉标点后相同，或者一句包含另一句 */
export function sameQuestion(a: string, b: string): boolean {
  const [x, y] = [plain(a), plain(b)];
  if (!x || !y) return false;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  return short === long || (short.length >= 5 && long.includes(short));
}

/** 几天内问过差不多的事，或者刚抽过同一个牌阵（每周、年度的不算）。只提醒，不拦着 */
export function askedBefore(past: PastSpread[], spread: { code: string; period: SpreadPeriod }, question: string, now: number, days = 7) {
  const recent = past.filter((p) => now - Date.parse(p.createdAt) < days * 86400000);
  const same = question.trim() ? recent.find((p) => p.question && sameQuestion(p.question, question)) : undefined;
  if (same) return { past: same, repeated: true };
  const drawn = spread.period === "DAY" ? recent.find((p) => p.code === spread.code) : undefined;
  return drawn ? { past: drawn, repeated: false } : null;
}

/** 下一副从哪天开始（东京日期） */
export function nextStart(end: string): string {
  return new Date(Date.parse(end + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
}
