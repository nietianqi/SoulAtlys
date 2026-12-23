// 测评多次作答的变化。不依赖 React，可以在 Node 里直接测试。
import type { QuizHistory } from "./types";

export const TREND_DAYS = [30, 90, 0] as const;
/** 至少做过这么多次才画图，两次的用对比表 */
export const TREND_MIN = 3;

export type Trend = { dates: string[]; lines: { key: string; label: string; values: number[] }[]; max: number; min: number };

/** 只取题目相同的几次，从早到晚。days 为 0 表示全部。维度测评用平均分（1–5），情境测评用次数 */
export function trend(history: QuizHistory, days: number, now: number): Trend {
  const list = history.attempts.filter((a) => a.comparable && (days === 0 || now - Date.parse(a.createdAt) < days * 86400000)).reverse();
  const scaled = history.kind === "SCALE";
  const lines = (list[0]?.counts ?? []).map(({ key, label }) => ({
    key, label, values: list.map((a) => {
      const c = a.counts.find((x) => x.key === key);
      return (scaled ? c?.score : c?.count) ?? 0;
    }),
  }));
  const total = list.length ? list[0].counts.reduce((n, c) => n + c.count, 0) : 0;
  return { dates: list.map((a) => a.createdAt), lines, min: scaled ? 1 : 0, max: scaled ? 5 : Math.max(total, 1) };
}
