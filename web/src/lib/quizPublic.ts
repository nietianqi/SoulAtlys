import { cacheLife, cacheTag } from "next/cache";
import { locales, type Locale } from "@/i18n/config";
import { PUBLIC_PAGES, publishedLocales } from "./pages";
import type { QuizDetail, QuizOutcomes, QuizSummary } from "./types";

// 测评介绍页和结果说明页在服务端直接取内容，搜索引擎第一次打开就能看到文字。只在服务端用。
// 能不能公开由后端决定（没有复核的测评不开放），所以不把测评内容复制到网页项目里。

const origin = process.env.API_ORIGIN ?? "http://localhost:8080";

/** 从后端取来的测评内容都带这个标记，后台改了就一起作废（app/refresh/quizzes） */
export const QUIZ_TAG = "quizzes";

/** NONE：没有这套测评，或者这种语言没有开放。DOWN：后端没有回应 */
export type Answer<T> = { state: "OK"; data: T } | { state: "NONE" } | { state: "DOWN" };

/**
 * Next.js 构建时拿名单里的第一套测评做样板，连同当时取到的内容一起封进通用外壳。以后每次作废，
 * 这一套的第一个访客（可能正好是搜索引擎）拿到的还是构建那天的内容。所以构建时取的和运行时取的分开存，互不相认。
 */
const read = <T>(path: string, locale: Locale) => stored<T>(path, locale, process.env.NEXT_PHASE === "phase-production-build" ? "build" : "serve");

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- moment 只用来区分是什么时候存的
async function stored<T>(path: string, locale: Locale, moment: "build" | "serve"): Promise<Answer<T>> {
  "use cache";
  cacheTag(QUIZ_TAG);
  const answer = await ask<T>(path, locale);
  // 后台登记、撤回复核或暂停时会主动作废。万一没通知到，过 5 分钟有人打开就更新；很久没人打开的，最多再给出 15 分钟前的内容。
  // 没取到时不留着，也不写进构建好的网页，下一个人打开时再试
  if (answer.state === "DOWN") cacheLife("seconds");
  else cacheLife({ stale: 300, revalidate: 300, expire: 900 });
  return answer;
}

async function ask<T>(path: string, locale: Locale): Promise<Answer<T>> {
  try {
    // 只由外面的 stored 缓存。不写 no-store 的话，Next.js 会把请求结果另存 15 分钟，撤回复核后迟迟不变，重新构建也会带上旧结果
    const res = await fetch(`${origin}/api${path}`, { cache: "no-store", headers: { "Accept-Language": locale }, signal: AbortSignal.timeout(3000) });
    if (res.ok) return { state: "OK", data: await res.json() };
    return { state: res.status === 404 ? "NONE" : "DOWN" };
  } catch {
    return { state: "DOWN" };
  }
}

/** 带着这个登录凭证的人是不是测评编辑。每次都问后端 */
export async function quizEditor(authorization: string | null): Promise<boolean> {
  if (!authorization) return false;
  try {
    const res = await fetch(`${origin}/api/ops/me`, { cache: "no-store", headers: { Authorization: authorization }, signal: AbortSignal.timeout(3000) });
    return res.ok && (await res.json()).editor === true;
  } catch {
    return false;
  }
}

/** 网址里的名字先检查一遍，再拼进后端地址 */
const valid = (slug: string) => /^[a-z][a-z-]{0,39}$/.test(slug);

export async function quizDetail(slug: string, locale: Locale): Promise<Answer<QuizDetail>> {
  return valid(slug) ? read<QuizDetail>(`/quizzes/${slug}`, locale) : { state: "NONE" };
}

export async function quizOutcomes(slug: string, locale: Locale): Promise<Answer<QuizOutcomes>> {
  return valid(slug) ? read<QuizOutcomes>(`/quizzes/${slug}/outcomes`, locale) : { state: "NONE" };
}

/** 这种语言里可以让搜索引擎收录的测评：开放，而且有真人复核记录。开发环境没有复核也开放，但不算 */
export async function reviewedQuizzes(locale: Locale): Promise<QuizSummary[]> {
  const list = await read<QuizSummary[]>("/quizzes", locale);
  return list.state === "OK" ? list.data.filter((q) => q.open && q.reviewed) : [];
}

/** 双人关系测评现在能不能做，有没有真人复核。判断规则和其他测评是同一套 */
export type PairStatus = { open: boolean; reviewed: boolean };
export const pairStatus = (locale: Locale): Promise<Answer<PairStatus>> => read<PairStatus>("/pairs/open", locale);

/** 一套测评（包括双人的，代码是 pair）可以收录的语言。介绍页、语言对照和站点地图都用它，保证一致 */
export async function quizLocales(slug: string): Promise<Locale[]> {
  if (slug === "pair") {
    const all = await Promise.all(locales.map(pairStatus));
    return locales.filter((_, i) => { const a = all[i]; return a.state === "OK" && a.data.open && a.data.reviewed; });
  }
  const lists = await Promise.all(locales.map(reviewedQuizzes));
  return locales.filter((_, i) => lists[i].some((q) => q.slug === slug));
}

/** 清单里的一个页面现在可以收录的语言：大多数看 lib/pages.ts，由复核决定的问后端 */
export async function openLocales(path: string): Promise<readonly Locale[]> {
  const review = PUBLIC_PAGES.find((p) => p.path === path)?.review;
  return review ? quizLocales(review) : publishedLocales(path);
}
