// 七天计划用到的数据和整理（服务端见 PlanService）。不依赖 React，可以在 Node 里直接测试。

export type PlanKind = "OBSERVE" | "RECORD" | "DO" | "FEEL" | "REPEAT" | "REVIEW";
export type PlanStep = { day: number; kind: PlanKind; label: string | null; text: string | null };
export const FEELINGS = ["EASIER", "SAME", "HARDER"] as const;
export type Feeling = (typeof FEELINGS)[number];

/** state 为 null 表示还没做 */
export type PlanDay = PlanStep & { state: "DONE" | "SKIPPED" | null; feeling: Feeling | null; note: string | null; doneOn: string | null };

/** ready 表示接下来这一天今天就能做，不能时看 opensOn；open 表示这套测评还能再做 */
export type Plan = {
  id: number; slug: string; title: string; status: "ACTIVE" | "DONE"; next: number | null; ready: boolean;
  startOn: string; opensOn: string; finishOn: string | null; remindHour: number | null; remindMail: boolean; retestOn: string | null; open: boolean; days: PlanDay[];
};

export type PlanBrief = {
  id: number; slug: string; title: string; status: "ACTIVE" | "DONE"; next: number | null; kind: PlanKind | null; ready: boolean;
  done: number; skipped: number; startOn: string; finishOn: string | null;
};

/** 可以选的提醒时间（东京时间）和再测一次的间隔，和服务端一致 */
export const REMIND_HOURS = [8, 12, 20] as const;
export const RETEST_DAYS = [14, 30, 90] as const;

/** 做完以后的小结：做了几天，哪几天轻松、哪几天有点难。只有具体做法的几天才列出来 */
export function planSummary(days: PlanDay[]) {
  const done = days.filter((d) => d.state === "DONE");
  const felt = (f: Feeling) => done.filter((d) => d.feeling === f && d.text);
  return { done: done.length, skipped: days.filter((d) => d.state === "SKIPPED").length, easier: felt("EASIER"), harder: felt("HARDER"), notes: done.filter((d) => d.note) };
}
