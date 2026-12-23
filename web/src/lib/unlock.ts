import type { Copy } from "@/i18n/unlock";

export type Item = "SPREAD" | "READING" | "REPORT";
/** HOUSE 是站内自己的广告；ADSENSE 和 GOOGLE（Ad Manager）是谷歌的 */
type AdProvider = "HOUSE" | "ADSENSE" | "GOOGLE";
export type AdTicket = { id: string; provider: AdProvider; unit: string | null; seconds: number };
/** pay、ad 为 null 表示这种方式现在不能用；membership 表示可以改为开通会员 */
export type Offer = {
  item: Item; target: string;
  state: "OPEN" | "LOCKED" | "DONE" | "NOT_READY" | "CLOSED";
  via: "PAID" | "AD" | "MEMBER" | null; left: number; until: string | null;
  pay: { amount: number; uses: number; days: number } | null;
  ad: { provider: AdProvider; seconds: number; uses: number; hours: number; left: number } | null;
  membership: boolean;
};
export type UnlockOrder = {
  orderNo: string; item: Item; target: string; amount: number; status: "WAITING" | "PAID" | "REVIEW" | "CLOSED";
  refund: "PENDING" | "DONE" | "FAILED" | null; refundable: boolean; createdAt: string; paidAt: string | null;
};
type Moment = { prompt: string; choice: string };
export type ReportPart = {
  key: string; label: string; count: number; score: number | null; position: string | null; level: "HIGH" | "MID" | "LOW" | null;
  gain: string | null; cost: string | null; high: string | null; low: string | null; step: string; up: Moment[]; down: Moment[]; mixed: boolean;
};
export type QuizReport = {
  sample: boolean; attemptId: number | null; slug: string; title: string; version: string; createdAt: string | null; kind: "CHOICE" | "SCALE";
  shape: "TIE" | "STEADY" | "TWO" | "MAIN" | "EVEN" | "ONE" | "SEVERAL"; total: number; top: string[]; parts: ReportPart[];
  plan: { day: number; kind: "OBSERVE" | "DO" | "REPEAT" | "REVIEW"; label: string | null; text: string | null }[];
  source: string | null; via: string | null; until: string | null;
};

export const offerPath = (item: Item, target = "") => `/unlocks?item=${item}` + (target ? `&target=${encodeURIComponent(target)}` : "");

/** 解锁后去哪里用 */
export function itemPath(item: Item, target: string): string {
  return item === "SPREAD" ? "/tarot/spread" : item === "READING" ? "/tarot/daily/result" : target ? `/quiz/${target}/report` : "/explore";
}

/** 单次付费的单号以 U 开头，预约的是另一种 */
export const isUnlockOrder = (no: string | null) => !!no?.startsWith("U");

/** 付款的下一步只能是 Stripe 收款页或站内页面 */
export function payStep(next: string): { external: boolean; to: string } | null {
  if (/^\/(talk\/pay\/sandbox|unlock)\?/.test(next)) return { external: false, to: next };
  try {
    return new URL(next).origin === "https://checkout.stripe.com" ? { external: true, to: next } : null;
  } catch {
    return null;
  }
}

/** 接口返回的错误带 status 和 code；断网时抛出的没有 */
type Failure = { status?: number; code?: string } | null;

export const unlockError = (u: Copy, fallback: string, e: unknown) => u.errors[(e as Failure)?.code ?? ""] ?? fallback;

/** 没有收到结果的领取可以再试一次；已经被拒绝的不用 */
export const canClaimAgain = (e: unknown) => {
  const f = e as Failure;
  return !f?.status || f.status >= 500 || f.code === "AD_TOO_SOON";
};
