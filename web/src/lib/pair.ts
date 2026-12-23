// 双人关系测评用到的数据和整理（服务端见 PairService）。不依赖 React，可以在 Node 里直接测试。

export const RELATIONS = ["PARTNER", "SPOUSE", "FRIEND", "FAMILY"] as const;
export type Relation = (typeof RELATIONS)[number];
export type PairState = "INVITED" | "EXPIRED" | "MINE" | "THEIRS" | "READY";
export type PairQuestion = { prompt: string; options: string[] };
export type PairPart = { key: string; name: string; mine: string; theirs: string; result: "HIGH" | "LOW" | "DIFF" | "MIX"; text: string; action: string };
export type PairReport = { parts: PairPart[]; care: { name: string; mine: string; theirs: string; same: boolean; text: string; give: string; take: string } };
export type PairInvite = { relation: Relation; name: string; own: boolean };
export type PairBrief = { id: number; owner: boolean; relation: Relation; state: PairState; theirName: string | null; createdAt: string };
export type Pair = {
  id: number; owner: boolean; relation: Relation; state: PairState; myName: string; theirName: string | null; code: string | null; expiresAt: string | null;
  agreed: boolean; mine: { key: string; name: string; level: "HIGH" | "MID" | "LOW"; label: string }[]; care: string; report: PairReport | null;
};

/** 没答完的草稿，只留在这次浏览里。题目改了数量或选项就不再用 */
export type PairDraft = { answers: number[]; index: number; name: string };

export function restorePair(raw: PairDraft | null, questions: PairQuestion[]): PairDraft {
  const empty = { answers: [], index: 0, name: "" };
  if (!raw || !Array.isArray(raw.answers) || raw.answers.length > questions.length || typeof raw.name !== "string") return empty;
  if (raw.answers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= questions[i].options.length)) return empty;
  if (!Number.isInteger(raw.index) || raw.index < 0 || raw.index > raw.answers.length) return empty;
  return raw;
}

/** 从哪一件事开始：先看差得最多的一项，没有的话看第一项。只建议一件，不列清单 */
export function startWith(report: PairReport): PairPart {
  return report.parts.find((p) => p.result === "DIFF") ?? report.parts.find((p) => p.result === "LOW") ?? report.parts[0];
}
