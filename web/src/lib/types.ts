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
  meaning: string;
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
  question: string;
  /** 没有开放的测评时为 null */
  recommendation: QuizRecommendation | null;
};

export type LenormandCard = { number: number; name: string; nameEn: string; topic: string };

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

export type ZodiacSign = { code: string; name: string; nameEn: string; glyph: string; from: string; to: string };

export type SignProfile = { sign: ZodiacSign; profile: Profile; recommendation: QuizRecommendation | null };

export type Relation = "LOVE" | "FRIEND" | "WORK" | "FAMILY";

/** 星座配对：只用两个星座，按元素组合给文案，不打分 */
export type MatchSide = { sign: ZodiacSign; element: string; elementName: string; communication: string };
export type MatchView = {
  me: MatchSide;
  other: MatchSide;
  pair: { title: string; rhythm: string; friction: string; tip: string };
  relation: Relation | null;
  recommendation: QuizRecommendation | null;
};

/** 今日一签：每人每个东京日期一支，不分吉凶 */
export type Lot = { number: number; term: string; verse: string; wish: string; people: string; work: string; step: string };
export type DailyLot = { date: string; lot: Lot; recommendation: QuizRecommendation | null };

export type LifePathProfile = { number: number; title: string; profile: Profile; recommendation: QuizRecommendation | null };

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
};

export type QuizDetail = QuizSummary & {
  intro: string;
  reviewer: { name: string; qualification: string; reviewedOn: string } | null;
  questions: { id: string; prompt: string; options: { label: string }[] }[];
  lastAttemptAt: string | null;
};

export type BehaviorCount = { key: string; label: string; count: number };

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
};

export type QuizHistory = {
  attempts: { id: number; createdAt: string; version: string; counts: BehaviorCount[]; comparable: boolean }[];
  comparison: {
    previousAt: string;
    currentAt: string;
    rows: { label: string; before: number; after: number; diff: number }[];
  } | null;
};

export type JournalSource = "TAROT" | "ANSWER_BOOK" | "QUIZ" | "LENORMAND" | "ZODIAC" | "NUMEROLOGY" | "WHEEL" | "MATCH" | "LOT" | "ASTRO_DICE" | "SPREAD" | "LOVE_PROMPT" | "OUTLOOK" | "REFLECTION";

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

export type GuideCard = { card: TarotCard; question: string };
export type TarotMonth = { today: string; month: string; days: { date: string; code: string }[] };
