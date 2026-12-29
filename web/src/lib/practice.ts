// 自助练习：六个能跟着做的练习。不依赖 React，可以在 Node 里直接测试。文字在 content/practice/，四种语言都要写。
export type PracticePath = "/practice/breathing" | "/practice/muscle-relaxation" | "/practice/grounding" | "/practice/cognitive-shuffle" | "/practice/thought-record" | "/practice/worry-time";

/** 做法和依据的出处，情绪词表和“心情低落”那一页也用。改做法前先看这些页面，不要凭印象写 */
export const SOURCES = {
  nhsBreath: ["NHS: Breathing exercises for stress", "https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/"],
  breathwork: ["Fincham et al. (2023), Scientific Reports", "https://www.nature.com/articles/s41598-022-27247-y"],
  kokoro: ["厚生労働省 こころの耳: セルフケア", "https://kokoro.mhlw.go.jp/selfcare/"],
  nccih: ["NCCIH: Relaxation Techniques", "https://www.nccih.nih.gov/health/relaxation-techniques-what-you-need-to-know"],
  medline: ["MedlinePlus: Relaxation techniques for stress", "https://medlineplus.gov/ency/patientinstructions/000874.htm"],
  who: ["WHO: Doing What Matters in Times of Stress", "https://www.who.int/publications/i/item/9789240003927"],
  shuffle: ["Beaudoin et al. (2016), Simon Fraser University", "https://summit.sfu.ca/item/16196"],
  nhsThought: ["NHS: Thought record", "https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/thought-record/"],
  ggia: ["Greater Good in Action (UC Berkeley): Naming Your Emotions", "https://ggia.berkeley.edu/practice/naming_your_emotions"],
  naming: ["Nook et al. (2021), Affective Science: Emotion naming and emotion regulation", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9383041/"],
  nhsLow: ["NHS: Low mood and depression", "https://www.nhs.uk/every-mind-matters/mental-health-issues/low-mood/"],
  nhsMood: ["NHS: Low mood, sadness and depression", "https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/"],
  nimh: ["NIMH: Depression", "https://www.nimh.nih.gov/health/publications/depression"],
  nhsWorry: ["NHS: Tackling your worries", "https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-worries/"],
} as const;

/** 顺序就是目录里的顺序：先是正难受时能马上做的，再是要写字的。next 是做完可以接着看的 */
export const PRACTICES: Record<PracticePath, { next: readonly string[]; sources: readonly (keyof typeof SOURCES)[] }> = {
  "/practice/breathing": { next: ["/practice/grounding", "/practice/muscle-relaxation", "/overthinking"], sources: ["nhsBreath", "breathwork", "kokoro", "nccih"] },
  "/practice/grounding": { next: ["/practice/breathing", "/practice/thought-record", "/someone-to-talk-to"], sources: ["who", "nccih"] },
  "/practice/muscle-relaxation": { next: ["/practice/breathing", "/practice/cognitive-shuffle", "/overthinking"], sources: ["medline", "nccih"] },
  "/practice/cognitive-shuffle": { next: ["/overthinking", "/practice/worry-time", "/practice/muscle-relaxation"], sources: ["shuffle", "nccih"] },
  "/practice/worry-time": { next: ["/practice/thought-record", "/overthinking", "/practice/breathing"], sources: ["nhsWorry"] },
  "/practice/thought-record": { next: ["/feelings", "/practice/worry-time", "/someone-to-talk-to"], sources: ["nhsThought"] },
};
export const PRACTICE_PATHS = Object.keys(PRACTICES) as PracticePath[];
export const isPractice = (path: string): path is PracticePath => Object.hasOwn(PRACTICES, path);

/** 做完以后的感觉，顺序和按钮一样。后端按这些名字存 */
export const FEELINGS = ["BETTER", "SAME", "WORSE"] as const;
/** 一个练习记过几次，其中几次觉得好一点。practice 是网址的最后一段 */
export type Tally = { practice: string; times: number; better: number };
/** 后端给的名字换成网址；认不出来的（以后去掉的练习）是 null，不显示 */
export const practicePath = ({ practice }: Pick<Tally, "practice">): PracticePath | null => (isPractice(`/practice/${practice}`) ? (`/practice/${practice}` as PracticePath) : null);

export type PracticePage = {
  name: string;
  /** 什么情况下用，目录里按这个找 */
  when: string;
  search: { title: string; description: string };
  title: string;
  lead: string;
  how: { heading: string; list: readonly string[] };
  parts: readonly (readonly [heading: string, body: string])[];
  /** 什么时候先停下、什么时候该去看医生。后面跟着求助入口 */
  care: string;
  faq: readonly (readonly [question: string, answer: string])[];
};
export type PracticeText = {
  catalog: {
    filters: readonly [all: string, quick: string, writing: string];
    timing: readonly [breath: string, grounding: string, worry: string, thought: string];
  };
  hub: { name: string; search: { title: string; description: string }; title: string; lead: string; note: string };
  labels: { finish: string; round: string; done: string; doneLine: string; care: string; sources: string; copy: string; copied: string; saveLogin: string };
  pages: Record<PracticePath, PracticePage>;
  /** patterns 和 PATTERNS 一一对应；phases 依次是吸气、停住、呼气、停住 */
  breath: { duration: string; minute: string; patterns: readonly (readonly [name: string, note: string])[]; phases: readonly [string, string, string, string] };
  muscle: { tense: string; relax: string; relaxLine: string; steps: readonly (readonly [part: string, how: string])[] };
  /** 和 GROUND 一一对应 */
  ground: { found: string; skip: string; steps: readonly (readonly [title: string, hint: string])[] };
  shuffle: { hint: string; stop: string; words: readonly string[] };
  thought: {
    examples: readonly { title: string; answers: readonly string[] }[];
    fields: readonly (readonly [label: string, hint: string])[];
  };
  worry: {
    examples: string;
    cases: readonly (readonly [situation: string, action: string, unknown: string])[];
    timer: string;
    finished: string;
    ask: string; add: string; full: string; can: string; cannot: string; step: string; later: string; remove: string; doList: string; laterList: string };
};

/** 每种呼吸法：吸、停、呼、停各几秒，做几轮。第一种不用停住，放在最前面 */
export const PATTERNS = [
  { beats: [4, 0, 6, 0], rounds: 12 },
  { beats: [4, 4, 4, 4], rounds: 8 },
  { beats: [4, 7, 8, 0], rounds: 4 },
] as const;
export type Pattern = { beats: (typeof PATTERNS)[number]["beats"]; rounds: number };
export const SLOW_MINUTES = [1, 2, 5] as const;
export type Minutes = (typeof SLOW_MINUTES)[number];
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
export const breathSeconds = ({ beats, rounds }: Pattern) => sum(beats) * rounds;

/** 只有无停顿的慢呼吸可调时长，其他两种按原有完整轮次进行。 */
export function timedBreath(which: number, minutes: Minutes): Pattern {
  if (which !== 0) return PATTERNS[which];
  const beats = PATTERNS[0].beats;
  return { beats, rounds: minutes * 60 / sum(beats) };
}

export function remainingTime(seconds: number) {
  const left = Math.max(0, seconds);
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/** 过了这么多秒时：第几轮、该做什么、这一段还剩几秒、圆圈该多大（0 到 1） */
export function breathAt(pattern: Pattern, elapsed: number) {
  const { beats } = pattern;
  const cycle = sum(beats);
  const at = Math.min(elapsed, breathSeconds(pattern) - 1);
  let into = at % cycle, phase = 0;
  while (into >= beats[phase]) into -= beats[phase++];
  // 圆圈在这一秒里走到的位置，页面用一秒的过渡连起来
  const full = [(into + 1) / beats[phase], 1, 1 - (into + 1) / beats[phase], 0][phase];
  return { round: Math.floor(at / cycle) + 1, phase, left: beats[phase] - into, size: full };
}

/** 肌肉放松每处先用力，再松开，各几秒 */
export const TENSE = 5;
export const RELAX = 15;
export function muscleAt(elapsed: number, steps: number) {
  const at = Math.min(elapsed, steps * (TENSE + RELAX) - 1);
  const into = at % (TENSE + RELAX);
  return { step: Math.floor(at / (TENSE + RELAX)), tense: into < TENSE, left: into < TENSE ? TENSE - into : TENSE + RELAX - into };
}

/** 着陆练习每一步要找几样 */
export const GROUND = [5, 4, 3, 2, 1] as const;

/** 认知洗牌多久换一个词 */
export const WORD_SECONDS = 8;
export function shuffled<T>(list: readonly T[], random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const MAX_WORRIES = 8;
export type Worry = { id: number; text: string; can: boolean | null; step: string };

/** 复制和存进心事用的文字：小标题一行，内容一行，没写的跳过 */
export const written = (pairs: readonly (readonly [string, string])[]) =>
  pairs.filter(([, value]) => value.trim()).map(([label, value]) => `${label}\n${value.trim()}`).join("\n\n");

export function worryText(list: readonly Worry[], labels: PracticeText["worry"]) {
  const lines = (items: readonly Worry[]) => items.map((w) => `・${w.text}${w.can && w.step.trim() ? ` → ${w.step.trim()}` : ""}`).join("\n");
  return written([[labels.doList, lines(list.filter((w) => w.can))], [labels.laterList, lines(list.filter((w) => w.can === false))], [labels.ask, lines(list.filter((w) => w.can === null))]]);
}

export const WORRY_MINUTES = [10, 15] as const;
export type PracticeFilter = "all" | "quick" | "writing";
export const FILTERS: readonly PracticeFilter[] = ["all", "quick", "writing"];

// 以首次打开的默认时长为准。没有固定用时的练习只标步骤，不猜时间。
export function practiceSummary(t: PracticeText) {
  const [breath, grounding, worry, thought] = t.catalog.timing;
  const muscle = t.muscle.steps.length * (TENSE + RELAX);
  const shuffle = t.shuffle.words.length * WORD_SECONDS;
  const data: Record<PracticePath, [label: string, seconds: number | null, writing: boolean]> = {
    "/practice/breathing": [breath, breathSeconds(PATTERNS[0]), false],
    "/practice/grounding": [grounding, null, false],
    "/practice/muscle-relaxation": [remainingTime(muscle), muscle, false],
    "/practice/cognitive-shuffle": [remainingTime(shuffle), shuffle, false],
    "/practice/worry-time": [worry, WORRY_MINUTES[0] * 60, true],
    "/practice/thought-record": [thought, null, true],
  };
  return PRACTICE_PATHS.map(path => {
    const [timing, seconds, writing] = data[path];
    const { when, name } = t.pages[path];
    return { path, name, when, timing, writing, quick: seconds !== null && seconds <= 180 };
  });
}
