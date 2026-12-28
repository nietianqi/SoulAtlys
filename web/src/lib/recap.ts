// 周回顾和月回顾用到的数据（服务端见 RecapController）。不依赖 React，可以在 Node 里直接测试。
import type { Tally } from "./practice";
import type { SpreadArchive } from "./spread";

export const RECAP_DAYS = [7, 30] as const;

/** mood 为 null 是没有记录；practice 是这一天做了七天计划里的练习 */
export type RecapDay = { date: string; mood: number | null; practice: boolean };

export type Recap = {
  days: RecapDay[]; recorded: number; practised: number; skipped: number; notes: number; asked: number; answered: number;
  quizzes: { slug: string; title: string; at: string }[]; /** 自助练习各记了几次 */ exercises: Tally[]; cards: SpreadArchive; next: "PLAN" | "MOOD" | "PORTRAIT";
};

/** 每种心情各记了几天，从最愉快到最低落 */
export function moodCounts(days: RecapDay[]): { mood: number; n: number }[] {
  return [4, 3, 2, 1, 0].map((mood) => ({ mood, n: days.filter((d) => d.mood === mood).length })).filter((x) => x.n > 0);
}

/** 一条记录都没有 */
export function blank(r: Recap): boolean {
  return r.recorded + r.practised + r.skipped + r.notes + r.asked + r.answered + r.quizzes.length + r.exercises.length + r.cards.cards === 0;
}
