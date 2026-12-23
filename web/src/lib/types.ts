// 与 server 的接口约定（见 server/README 或各 Controller）
import type { Topic } from "./records";

export type ThemeKey = "LOVE" | "PEOPLE" | "WORK" | "SELF";

export type User = { id: number; email: string; displayName: string };

export type TarotCard = {
  code: string;
  number: number;
  roman: string;
  name: string;
  nameEn: string;
  keyword: string;
  /** 另外三个关键词 */
  keywords: string[];
  meaning: string;
  /** 传统牌面上画了什么 */
  scene: string;
  /** 要留意的地方，只有 22 张大牌有 */
  watch: string | null;
  /** 今天可以做的一小步 */
  act: string;
};

export type QuizRecommendation = {
  slug: string;
  title: string;
  questionCount: number;
  note: string | null;
};

export type DailyCard = {
  date: string;
  theme: ThemeKey | null;
  card: TarotCard;
  /** 这张牌放到所选主题里的解读，没选主题时为 null */
  reading: string | null;
  question: string;
  /** 没有开放的测评时为 null */
  recommendation: QuizRecommendation | null;
};

export type LenormandCard = {
  number: number;
  name: string;
  nameEn: string;
  topic: string;
  keywords: string[];
  /** 这个图案为什么有这层意思 */
  symbol: string;
  love: string;
  work: string;
};

export type LenormandPair = {
  date: string;
  topicCard: LenormandCard;
  hintCard: LenormandCard;
  reading: string;
  question: string;
  recommendation: QuizRecommendation | null;
};

/** 星座和生命灵数共用的四段档案 */
export type Profile = { traits: string; communication: string; stress: string; tip: string };

/** 档案的展开部分，星座和生命灵数共用 */
export type ProfileDetail = { keywords: string[]; love: string; friends: string; work: string; recharge: string };

export type ZodiacSign = { code: string; name: string; nameEn: string; glyph: string; from: string; to: string };

export type SignProfile = {
  sign: ZodiacSign;
  facts: { element: string; mode: string; ruler: string };
  profile: Profile;
  detail: ProfileDetail;
  recommendation: QuizRecommendation | null;
};

export type Relation = "LOVE" | "FRIEND" | "WORK" | "FAMILY";

/** 星座配对：只用两个星座，按元素和模式的组合给文案，不打分 */
export type MatchSide = { sign: ZodiacSign; element: string; elementName: string; mode: string; modeName: string; communication: string };
export type MatchView = {
  me: MatchSide;
  other: MatchSide;
  pair: { title: string; rhythm: string; friction: string; tip: string; spark: string; together: string; opener: string };
  mode: { title: string; body: string };
  relation: Relation | null;
  recommendation: QuizRecommendation | null;
};

/** 今日一签：每人每个东京日期一支，不分吉凶 */
export type Lot = {
  number: number;
  term: string;
  verse: string;
  /** 用白话解释签诗 */
  reading: string;
  wish: string;
  people: string;
  work: string;
  love: string;
  outing: string;
  lost: string;
  step: string;
};
export type DailyLot = { date: string; lot: Lot; recommendation: QuizRecommendation | null };

export type LifePathProfile = {
  number: number;
  title: string;
  profile: Profile;
  detail: ProfileDetail;
  recommendation: QuizRecommendation | null;
};

export type AnswerPage = {
  page: number;
  answer: string;
  followUp: string;
};

export type AnswerBookState = {
  used: number;
  remaining: number;
  limit: number;
  last: AnswerPage | null;
};

export type QuizSummary = {
  slug: string;
  title: string;
  direction: string;
  /** 七个方向之一，与倾诉咨询的方向、社区板块共用 */
  area: string;
  topic: string;
  questionCount: number;
  minutes: number;
  version: string;
  glyph: string;
  open: boolean;
  /** CHOICE 情境测评，按做法计次；SCALE 维度测评，按同意度计 1–5 分 */
  kind: "CHOICE" | "SCALE";
};

export type QuizDetail = QuizSummary & {
  intro: string;
  reviewer: { name: string; qualification: string; reviewedOn: string } | null;
  questions: { id: string; prompt: string; options: { label: string }[] }[];
  lastAttemptAt: string | null;
  dimensions: { label: string; about: string }[];
  source: string | null;
};
/** 一项解读。score、low、high、position 只有维度测评有 */
export type QuizReading = {
  key: string;
  label: string;
  about: string | null;
  count: number;
  score: number | null;
  low: string | null;
  high: string | null;
  position: string | null;
  observation: string | null;
  condition: string;
  tip: string;
};

/** score 只有维度测评有：1–5 分的平均分 */
export type BehaviorCount = { key: string; label: string; count: number; score?: number | null };

export type FeedbackReason = "SITUATION" | "DIFFICULT" | "UNCLEAR" | "OTHER";
export type Feedback = "HELPFUL" | "NEUTRAL" | "NOT_HELPFUL";

export type QuizResult = {
  attemptId: number;
  slug: string;
  title: string;
  version: string;
  createdAt: string;
  counts: BehaviorCount[];
  top: string[];
  observation: string;
  condition: string;
  tip: string;
  basis: { question: string; choice: string; behavior: string }[];
  saved: boolean;
  feedback: Feedback | null;
  feedbackReason: FeedbackReason | null;
  feedbackVersion: number;
  /** 游客结果存在标签页里，升级前存下的没有以下几项 */
  kind?: "CHOICE" | "SCALE";
  readings?: QuizReading[];
  source?: string | null;
  next?: QuizRecommendation | null;
};

/** 我的画像。traits 是最能说明这次结果的几项：情境测评看 count，维度测评看 position */
export type PortraitQuiz = {
  slug: string;
  title: string;
  glyph: string;
  kind: "CHOICE" | "SCALE";
  questionCount: number;
  minutes: number;
  adds: string;
  open: boolean;
  latest: {
    attemptId: number;
    createdAt: string;
    times: number;
    outdated: boolean;
    observation: string | null;
    traits: { label: string; count: number; score: number | null; position: string | null }[];
  } | null;
};
export type Portrait = {
  seen: number;
  total: number;
  areas: { area: Topic; direction: string; quizzes: PortraitQuiz[] }[];
  next: QuizRecommendation | null;
};

export type QuizHistory = {
  attempts: { id: number; createdAt: string; version: string; counts: BehaviorCount[]; comparable: boolean }[];
  comparison: {
    previousAt: string;
    currentAt: string;
    rows: { label: string; before: number; after: number; diff: number; beforeScore: number | null; afterScore: number | null }[];
  } | null;
  kind: "CHOICE" | "SCALE";
};

export type JournalSource = "TAROT" | "ANSWER_BOOK" | "QUIZ" | "LENORMAND" | "ZODIAC" | "NUMEROLOGY" | "WHEEL" | "MATCH" | "LOT" | "ASTRO_DICE" | "SPREAD" | "LOVE_PROMPT" | "OUTLOOK" | "REFLECTION" | "TALK";

/** 心事记录（PRD F03）：事实、感受、下一步至少一项。pending 表示写了下一步、还没试过、记录未结束 */
export type JournalEntry = {
  id: number;
  title: string | null;
  topic: Topic | null;
  fact: string | null;
  feeling: string | null;
  nextStep: string | null;
  pending: boolean;
  stepTried: boolean;
  status: "OPEN" | "ENDED";
  rev: number;
  sourceKind: JournalSource | null;
  sourceLabel: string | null;
  remindAt: string | null;
  remindMail: boolean;
  reviews: number;
  tried: number;
  stepAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReviewOutcome = "TRIED" | "NOT_YET" | "CHANGED";
export type JournalEventKind = "STEP" | ReviewOutcome | "ENDED" | "REOPENED";
export type JournalEvent = { id: number; entryId: number; kind: JournalEventKind; step: string | null; note: string | null; at: string };
export type JournalDetail = { entry: JournalEntry; events: JournalEvent[] };
export type JournalSaved = { entry: JournalEntry; crisis: boolean };
export type TimelineItem = JournalEvent & { title: string | null; topic: Topic | null };
export type MoodDay = { date: string; mood: number; note: string | null };

/** themes 是四个主题各一句解读，只有 22 张大牌有 */
export type GuideCard = { card: TarotCard; question: string; themes: Record<ThemeKey, string> | null };
export type TarotMonth = { today: string; month: string; days: { date: string; code: string; echo: boolean | null }[] };
