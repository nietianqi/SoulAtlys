// 情绪词表：9 类感受，每类 10 个词。不依赖 React，可以在 Node 里直接测试。
// 词表在 content/feelings/words/，四种语言各自选当地人真的会说的词，不是互相翻译，所以同一个位置上的词不一定对应。
import type { SOURCES } from "./practice";

export const FAMILIES = ["LOW", "ANXIOUS", "ANGRY", "LONELY", "HURT", "ASHAMED", "TIRED", "CALM", "HAPPY"] as const;
export type Family = (typeof FAMILIES)[number];
export const PER_FAMILY = 10;
export const WORD_COUNT = FAMILIES.length * PER_FAMILY;
/** 一次最多选几个：再多就说不清是哪一种了 */
export const MAX_PICKS = 3;

export type FeelingWord = readonly [word: string, meaning: string];
export type FeelingWords = Record<Family, { name: string; words: readonly FeelingWord[] }>;

/** 每一类选完以后可以去的公开页面。平静和开心不用“处理”，只提醒记下来 */
export const NEXT: Record<Family, string | null> = {
  LOW: "/feeling-down",
  ANXIOUS: "/practice/worry-time",
  ANGRY: "/practice/breathing",
  LONELY: "/someone-to-talk-to",
  HURT: "/someone-to-talk-to",
  ASHAMED: "/practice/thought-record",
  TIRED: "/practice/muscle-relaxation",
  CALM: null,
  HAPPY: null,
};

/** 低落这一类的最后一个词是“绝望”。选到它时先给求助入口，不接着推荐练习 */
export const heavyWord = (words: FeelingWords) => words.LOW.words.at(-1)![0];
export const isHeavy = (words: FeelingWords, word: string) => heavyWord(words) === word;

export const familyOf = (words: FeelingWords, word: string): Family | undefined => FAMILIES.find((f) => words[f].words.some(([w]) => w === word));

/** 点一下选上，再点一下取消。选满以后不再加 */
export function toggle(picked: readonly string[], word: string): readonly string[] {
  if (picked.includes(word)) return picked.filter((w) => w !== word);
  return picked.length < MAX_PICKS ? [...picked, word] : picked;
}

/** 把一个词接到已经写的感受后面。sep 是这种语言列举时用的符号 */
export function addWord(text: string, word: string, sep: string, max: number): string {
  const before = text.trimEnd();
  const joined = !before ? word : /[\n]$/.test(text) ? text + word : /[，。、！？；：,.!?;:]$/.test(before) ? `${before}${sep.endsWith(" ") ? " " : ""}${word}` : before + sep + word;
  return joined.length <= max ? joined : text;
}

export type FeelingsPage = {
  name: string;
  search: { title: string; description: string };
  title: string;
  lead: string;
  tool: {
    ask: string;
    /** {n} 是最多选几个 */
    hint: string;
    full: string;
    /** 一类里选好以后跳到结果的按钮 */
    go: string;
    /** 结果的小标题，也是复制和保存时的第一行 */
    now: string;
    none: string;
    why: string;
    whyHint: string;
    heavy: string;
  };
  /** 这一类感受多半在说什么，可以先做哪一件小事 */
  families: Record<Family, { about: string; next: string }>;
  how: { heading: string; list: readonly string[] };
  /** 容易弄混的几组：两个词，怎么分 */
  differ: { heading: string; pairs: readonly (readonly [names: string, how: string])[] };
  /** 别的语言里的词：原文、语言和读音、意思 */
  elsewhere: { heading: string; lead: string; words: readonly (readonly [word: string, reading: string, meaning: string])[] };
  parts: readonly (readonly [heading: string, body: string])[];
  care: string;
  faq: readonly (readonly [question: string, answer: string])[];
};

export const FEELINGS_SOURCES: readonly (keyof typeof SOURCES)[] = ["ggia", "naming", "nhsLow"];
export const FEELINGS_NEXT = ["/practice/thought-record", "/feeling-down", "/comfort"] as const;
