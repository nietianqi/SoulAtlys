import type { Locale } from "@/i18n/config";

export type ReviewState = "NONE" | "CHANGES" | "APPROVED";

export type ReviewItem = {
  slug: string;
  /** 双人关系测评没有标题，用界面文字 */
  title: string | null;
  version: string;
  questionCount: number;
  paused: boolean;
  langs: { lang: Locale; state: ReviewState; changed: boolean; live: boolean }[];
  history: {
    id: number; version: string; langs: Locale[]; name: string; qualification: string; reviewedOn: string;
    conclusion: "APPROVED" | "CHANGES"; note: string | null; createdAt: string;
  }[];
};

export type ReviewDesk = { required: boolean; items: ReviewItem[] };

type ResultText = { label?: string | null; observation: string; condition: string; tip: string };
type PairQuestion = { prompt: string; options: string[] };
type DuoText = { text: string; action?: string | null };

/** 给复核人看的全文。quiz 和 pair 只有一个 */
export type ReviewSheet = {
  slug: string;
  version: string;
  quiz: {
    title: string; intro: string; source: string | null; adds: string; scale: string[] | null; focus: string | null;
    behaviors: { key: string; label: string; about: string | null }[];
    questions: { id: string; prompt: string; behavior: string | null; reverse: boolean | null; options: { label: string; behavior: string; points: number | null }[] }[];
    results: Record<string, ResultText>;
    tie: ResultText;
    balanced: ResultText | null;
  } | null;
  report: Record<string, Partial<Record<"gain" | "cost" | "high" | "low" | "step", string | null>>> | null;
  pair: {
    parts: { key: string; name: string; high: string; mid: string; low: string; questions: PairQuestion[]; texts: Record<string, DuoText> }[];
    care: { name: string; kinds: Record<string, { label: string; action: string }>; questions: PairQuestion[]; texts: Record<string, DuoText> };
  } | null;
};
