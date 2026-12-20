import type { QuizDetail } from "./types";

export type QuizDraft = {
  version: string;
  owner: number | null;
  slug: string;
  attemptKey: string;
  ids: string[];
  answers: number[];
  flags: boolean[];
  index: number;
};

export const draftKey = (slug: string) => "quizDraft." + slug;

export function beginQuiz(quiz: QuizDetail, owner: number | null, attemptKey: string): QuizDraft {
  return {
    version: quiz.version, owner, slug: quiz.slug, attemptKey,
    ids: quiz.questions.map(q => q.id), answers: [],
    flags: quiz.questions.map(() => false), index: 0,
  };
}

// Answer indices are stable across translations of the same question version.
export function restoreQuiz(raw: string | null | undefined, quiz: QuizDetail, owner: number | null): QuizDraft | null {
  if (!raw) return null;
  try {
    const d: QuizDraft = JSON.parse(raw);
    const n = quiz.questions.length;
    if (!d || d.version !== quiz.version || d.owner !== owner || d.slug !== quiz.slug ||
        typeof d.attemptKey !== "string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(d.attemptKey) ||
        !Array.isArray(d.ids) || d.ids.length !== n || d.ids.some((id,i) => id !== quiz.questions[i].id) ||
        !Array.isArray(d.flags) || d.flags.length !== n || d.flags.some(v => typeof v !== "boolean") ||
        !Array.isArray(d.answers) || d.answers.length > n ||
        d.answers.some((v,i) => !Number.isInteger(v) || v < 0 || v >= quiz.questions[i].options.length) ||
        !Number.isInteger(d.index) || d.index < 0 || d.index > d.answers.length) return null;
    return d;
  } catch { return null; }
}
