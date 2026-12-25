// 问一件事用到的数据和日期计算（服务端见 MatterService）。只用 Date 和 Intl，方便在 Node 里直接测试。
import type { TarotCard, ThemeKey } from "./types";

export const SCENES = ["CRUSH", "TOGETHER", "CONFLICT", "LETGO", "JOB", "STUDY", "PEOPLE", "UNSURE"] as const;
export type Scene = (typeof SCENES)[number];
export const OUTCOMES = ["BETTER", "SAME", "HARDER", "OVER"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** 恋爱专题带着问题过来时，放在 scratch 里的名字 */
/** 没登录时写到一半的那件事。带着新的问题或新的场景过来时要先删掉，不然会接着旧的那件 */
export const MATTER_DRAFT = "matterDraft";
export const ASK_QUESTION = "askQuestion";

/** 约几天后回来看看 */
export const ASK_DAYS = [3, 7] as const;

export type MatterDraw = {
  no: number;
  date: string;
  reading: { card: TarotCard; reading: string; question: string };
  answers: { outcome: Outcome; note: string | null; at: string }[];
};

export type Matter = {
  id: number;
  rev: number;
  scene: Scene;
  question: string | null;
  status: "OPEN" | "DONE";
  askOn: string | null;
  askMail: boolean;
  crisis: boolean;
  canDraw: boolean;
  /** 有了新进展，但今天已经抽过，明天起才能再抽 */
  drewToday: boolean;
  createdAt: string;
  draws: MatterDraw[];
};

export type MatterBrief = {
  id: number;
  scene: Scene;
  question: string | null;
  status: "OPEN" | "DONE";
  askOn: string | null;
  /** 最近一张牌的日期和代码 */
  date: string;
  code: string;
  outcome: Outcome | null;
  draws: number;
};

export type MatterSaved = { matter: Matter; crisis: boolean };
export type LookBackItem = { matter: MatterBrief | null; yesterday: { date: string; card: TarotCard } | null };

const themes: Record<Scene, ThemeKey> = {
  CRUSH: "LOVE", TOGETHER: "LOVE", CONFLICT: "LOVE", LETGO: "LOVE", JOB: "WORK", STUDY: "WORK", PEOPLE: "PEOPLE", UNSURE: "SELF",
};

/** 场景用哪个主题的牌义，和服务端一致 */
export function sceneTheme(scene: Scene): ThemeKey {
  return themes[scene];
}

export function isScene(value: unknown): value is Scene {
  return SCENES.includes(value as Scene);
}

/** 登录前选好的内容。牌由 key 决定，登录后还是同一张 */
export type MatterDraft = { key: string; scene: Scene; question: string; askIn: number | null; mail: boolean };

/** 草稿来自浏览器存储，字段不对就当没有 */
export function matterDraft(raw: unknown): MatterDraft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const d = raw as Partial<MatterDraft>;
  if (typeof d.key !== "string" || !isScene(d.scene) || typeof d.question !== "string") return null;
  const askIn = ASK_DAYS.find((n) => n === d.askIn) ?? null;
  return { key: d.key, scene: d.scene, question: d.question.slice(0, 200), askIn, mail: askIn !== null && d.mail === true };
}

/** 约好的日子到了，可以问后续了 */
export function isDue(m: { status: string; askOn: string | null }, today: string): boolean {
  return m.status === "OPEN" && m.askOn !== null && m.askOn <= today;
}

/** 东京日期（yyyy-mm-dd）按界面语言显示成几月几日 */
export function dayLabel(day: string, locale: string, year = false): string {
  return new Intl.DateTimeFormat(locale, { ...(year && { year: "numeric" }), month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(day + "T00:00:00Z"));
}
