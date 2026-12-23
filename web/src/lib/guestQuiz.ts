import { api } from "./api";
import { parse, scratch } from "./hooks";
import type { QuizResult } from "./types";

/** 游客的结果只在这个标签页里。answers 是逐题选择，登录时用来核对并存进账号 */
export type GuestQuizResult = QuizResult & { answers?: number[] };

const PREFIX = "sa.quizResult.";

/** 这个标签页里做完、还没存进账号的结果 */
export function guestResults(): GuestQuizResult[] {
  return Object.keys(sessionStorage)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => parse<GuestQuizResult>(sessionStorage.getItem(key)))
    .filter((r): r is GuestQuizResult => !!r && !r.saved && Number.isInteger(r.attemptId) && Array.isArray(r.answers));
}

/**
 * 登录后把结果存进账号，要在换好登录凭证之后调用。
 * 没连上时把结果放回标签页，可以在结果页补存；服务端认为对不上的直接丢掉。
 * 返回存进去了几份，没连上为 null。
 */
export async function keepResults(list: GuestQuizResult[]): Promise<number | null> {
  if (!list.length) return 0;
  try {
    const { claimed } = await api<{ claimed: { attemptId: number; slug: string }[] }>("/quiz-attempts/claim", {
      method: "POST",
      body: { items: list.map((r) => ({ id: r.attemptId, answers: r.answers })) },
    });
    for (const c of claimed) scratch.set(`quizResult.${c.slug}`, { saved: true, attemptId: c.attemptId });
    return claimed.length;
  } catch {
    for (const r of list) scratch.set(`quizResult.${r.slug}`, r);
    return null;
  }
}
