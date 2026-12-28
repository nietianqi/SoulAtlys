"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Messages } from "@/i18n/messages";
import { ApiError } from "./api";
import { uuid } from "./uuid";
import { useBrowserValue } from "./hooks";
import type { Outcome } from "./matter";

// 与 server 的 talk、notify、community、ops 接口约定

export type Kind = "LISTENER" | "COUNSELOR";
export type Mode = "TEXT" | "VOICE" | "VIDEO";
export type Direction = "LOVE" | "JAPAN_LIFE" | "EMOTION" | "FAMILY" | "PEOPLE" | "WORK" | "SELF";
export type SessionLang = "zh-Hans" | "ja" | "en" | "ko";

export const DIRECTIONS: Direction[] = ["LOVE", "JAPAN_LIFE", "EMOTION", "FAMILY", "PEOPLE", "WORK", "SELF"];
export const SESSION_LANGS: SessionLang[] = ["zh-Hans", "ja", "en", "ko"];

export type ProviderCard = {
  id: number;
  kind: Kind;
  name: string;
  glyph: string;
  languages: SessionLang[];
  modes: Mode[];
  directions: Direction[];
  qualification: { name: string; issuer: string; verifiedOn: string } | null;
  trainingOn: string | null;
  nextSlot: string | null;
  price: number;
  minutes: number;
};

export type Slot = { id: number; startsAt: string };

export type ProviderDetail = {
  card: ProviderCard;
  bio: string | null;
  bioLang: SessionLang | null;
  limits: string | null;
  limitsLang: SessionLang | null;
  certifiedReply: boolean;
  slots: Slot[];
  terms: string;
};

export type BookingStatus =
  | "LOCKED"
  | "CONFIRMING"
  | "BOOKED"
  | "IN_PROGRESS"
  | "NO_SHOW_REVIEW"
  | "COMPLETED"
  | "CANCELLED"
  | "LOCK_EXPIRED";

export type Booking = {
  code: string;
  status: BookingStatus;
  kind: Kind;
  lang: SessionLang;
  mode: Mode;
  direction: Direction | null;
  price: number;
  minutes: number;
  startsAt: string;
  endsAt: string;
  opensAt: string;
  lockUntil: string;
  serverNow: string;
  provider: { id: number; kind: Kind; name: string; glyph: string; qualification: string | null };
  order: { orderNo: string; status: string; method: string; amount: number; refunded: number; pendingRefund: number; refundFailed: boolean; escalated: boolean } | null;
  shareText: string | null;
  shareRevoked: boolean;
  shareVersion: number;
  fit: "GOOD" | "NEUTRAL" | "MISMATCH" | null;
  canReview: boolean;
  /** 谈完后约好回来看看的日子和最近一次回答，只有本人能看到 */
  followUp: { askOn: string | null; askMail: boolean; outcome: Outcome | null; answeredAt: string | null } | null;
  canEnter: boolean;
  effectiveMinutes: number | null;
  referral: boolean;
  absentParty: "USER" | "PROVIDER" | "BOTH" | null;
  reschedulesUsed: number;
  terms: string;
};

export type ChangeOptions = {
  window: "EARLY" | "LATE" | "STARTED";
  canCancel: boolean;
  refund: number;
  canReschedule: boolean;
  reschedulesLeft: number;
  slots: Slot[];
  serverNow: string;
};

export type Msg = { id: number; sender: "USER" | "PROVIDER"; body: string; at: string };

export type RoomView = {
  code: string;
  role: "USER" | "PROVIDER";
  kind: Kind;
  mode: Mode;
  lang: SessionLang;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  opensAt: string;
  serverNow: string;
  canEnter: boolean;
  started: boolean;
  ended: boolean;
  providerName: string;
  share: string | null;
  counterpartOnline: boolean;
  messages: Msg[];
  messagesClosed: boolean;
  effectiveMinutes: number | null;
  refunded: number;
  referral: boolean;
  crisis: boolean;
};

export type WaitlistEntry = { id: number; excludeId: number | null; mode: Mode | null; kind: Kind; lang: SessionLang; direction: Direction | null; fromDate: string; toDate: string; status: string; providerId: number | null; providerName: string | null };

/** 我谈过的人。slots 是照上次的语言和方式能直接约的最近几个空档，next 是已经约好的下一场，waitId 有值表示正在等这位的空档 */
export type Person = {
  card: ProviderCard;
  available: boolean;
  lastAt: string;
  times: number;
  lang: SessionLang;
  mode: Mode;
  direction: Direction | null;
  slots: Slot[];
  next: { code: string; startsAt: string } | null;
  waitId: number | null;
};

/** 约好回来看看的日子到了的一场 */
export type TalkDue = { code: string; startsAt: string };

export type WorkMe = {
  id: number;
  kind: Kind;
  name: string;
  status: string;
  sellable: boolean;
  issues: ("PAUSED" | "QUALIFICATION_EXPIRED" | "SUPERVISION_OVERDUE")[];
  languages: SessionLang[];
  modes: Mode[];
  certifiedReply: boolean;
  minutes: number;
};

export type WorkBooking = {
  code: string;
  startsAt: string;
  endsAt: string;
  lang: SessionLang;
  mode: Mode;
  status: BookingStatus;
  share: string | null;
  canEnter: boolean;
  effectiveMinutes: number | null;
};

export type WorkSlot = { id: number; startsAt: string; endsAt: string; status: "OPEN" | "LOCKED" | "BOOKED" | "OFF" };

export type Settlements = {
  lines: {
    code: string;
    startsAt: string;
    paid: number;
    refunded: number;
    base: number;
    providerAmount: number;
    settlement: "READY" | "REFUNDING" | "FROZEN" | "PAID_OUT";
    period: string;
  }[];
  readyTotal: number;
  frozenCount: number;
};

export type NotificationItem = { id: number; kind: string; params: Record<string, string>; link: string | null; read: boolean; createdAt: string };
export type Inbox = { items: NotificationItem[]; unread: number };

// ---------- 社区 ----------

export type Board = { code: Direction; open: boolean; tags: string[] };
export type PostKind = "HELP" | "SHARE" | "HOLE";
export type Mood = "SAD" | "LONELY" | "ANXIOUS" | "ANGRY" | "TIRED" | "CALM" | "HAPPY";
export type ReactionKind = "HUG" | "UNDERSTAND" | "COMPANY" | "BLESS";
export type ReplyMode = "REACTIONS" | "REPLIES";
export const MOODS: Mood[] = ["SAD", "LONELY", "ANXIOUS", "ANGRY", "TIRED", "CALM", "HAPPY"];
/** 今日心情的六个选项 */
export const FEELINGS: Mood[] = ["CALM", "HAPPY", "SAD", "ANXIOUS", "ANGRY", "LONELY"];
/** 求助状态：等待回应、已有回应由有没有有效回应决定，其余由作者自己选 */
export type Care = "WAITING" | "ANSWERED" | "MORE" | "HELPED" | "PAUSED";
/** 每日话题，周一到周日各一个 */
export type TopicCode = "TIRED" | "NEED" | "FRIENDS" | "ABROAD" | "THANKS" | "CHOICE" | "NEXT_WEEK"
  | "SMALL_JOY" | "UNSAID" | "REPLY" | "HOMESICK" | "COMFORT" | "BREAKUP" | "REST" | "BOUNDARY" | "LOVED" | "ALONE" | "CULTURE"
  | "BETTER" | "LETTER" | "HABIT" | "STRESS" | "FIGHT" | "KINDNESS" | "WORDS" | "LET_GO" | "CRUSH" | "LOOK_FORWARD";
export const REACTIONS: ReactionKind[] = ["HUG", "UNDERSTAND", "COMPANY", "BLESS"];
export type CommunityMeta = { boards: Board[]; avatars: string[]; reportReasons: string[]; moods: Mood[]; reactions: ReactionKind[]; /** 最近七天的话题，今天的在最前 */ topics: TopicCode[] };
export type CommunityProfile = { nickname: string; avatar: string; notifyReplies: boolean };

/** 列表卡片。匿名树洞 nickname 为空、只有 anonName；reactions 为共鸣总数，作者隐藏数字时为空；replyMode 只有树洞有；care 只有求助和收回应的树洞有 */
export type PostCard = {
  id: number;
  board: Direction;
  kind: PostKind;
  want: "LISTEN" | "ADVICE" | "SIMILAR" | null;
  mood: Mood | null;
  replyMode: ReplyMode | null;
  lang: SessionLang;
  title: string;
  excerpt: string;
  tags: string[];
  nickname: string | null;
  anonName: string | null;
  avatar: string;
  lateNight: boolean;
  replies: number;
  reactions: number | null;
  cardKind: "TAROT" | "QUIZ" | null;
  publishedAt: string;
  topic: TopicCode | null;
  care: Care | null;
  followedUp: boolean;
};

export type SharedCard =
  | { kind: "TAROT"; theme: string | null; tarot: { card: { code: string; roman: string; name: string; nameEn: string; keyword: string }; question: string }; quiz: null }
  | { kind: "QUIZ"; theme: null; tarot: null; quiz: { slug: string; title: string; counts: { key: string; label: string; count: number; score?: number | null }[]; top: string[] } };

export type CommentView = {
  id: number;
  nickname: string | null;
  anonName: string | null;
  avatar: string;
  role: "USER" | "MODERATOR" | "COUNSELOR" | "COMPANION";
  providerId: number | null;
  body: string;
  status: "VISIBLE" | "PENDING";
  mine: boolean;
  byAuthor: boolean;
  helpful: boolean;
  replyTo: { id: number; nickname: string | null; anonName: string | null; excerpt: string } | null;
  replyToRemoved: boolean;
  createdAt: string;
  /** 只在刚发出时可能为 true：命中风险词，给写的人看求助资源 */
  crisis: boolean;
  /** 只在刚发出时可能为 true：太短，帖子还留在“等你回应” */
  brief: boolean;
  /** 作者写的“后来怎么样了” */
  followUp: boolean;
};

export type PostStatus = "PENDING" | "PUBLISHED" | "REJECTED" | "SUSPENDED" | "REMOVED";

export type PostView = {
  id: number;
  board: Direction;
  kind: PostKind;
  want: PostCard["want"];
  mood: Mood | null;
  replyMode: ReplyMode | null;
  visibility: "PUBLIC" | "DAY";
  lateNight: boolean;
  /** 只对作者本人为 true：24 小时后不再公开的树洞已到期 */
  expired: boolean;
  lang: SessionLang;
  title: string;
  body: string;
  tags: string[];
  nickname: string | null;
  anonName: string | null;
  avatar: string;
  status: PostStatus;
  reviewReason: string | null;
  publishedAt: string | null;
  version: number;
  card: SharedCard | null;
  mine: boolean;
  /** 第一条回应要不要发邮件。只有作者本人、还没有人回应过时才有值 */
  mailReply: boolean | null;
  bookmarked: boolean;
  followingAuthor: boolean;
  canCertifiedReply: boolean;
  canReply: boolean;
  pendingRevision: "PENDING" | "REJECTED" | "APPROVED" | null;
  replies: number;
  hideCounts: boolean;
  /** 四种共鸣的数字；作者隐藏数字时对他人为空 */
  reactions: Record<ReactionKind, number> | null;
  myReaction: ReactionKind | null;
  comments: CommentView[];
  topic: TopicCode | null;
  care: Care | null;
  /** 以下两项只有作者本人可能为 true：有陪伴者正在写回应；该把求助资源放到眼前 */
  companion: boolean;
  support: boolean;
};

export type Reactions = { counts: Record<ReactionKind, number> | null; mine: ReactionKind | null };

export type MyPost = {
  id: number;
  kind: PostKind;
  title: string;
  excerpt: string;
  board: Direction;
  status: PostStatus;
  reviewReason: string | null;
  revisionStatus: "PENDING" | "REJECTED" | "APPROVED" | null;
  expired: boolean;
  createdAt: string;
  replies: number;
  topic: TopicCode | null;
  care: Care | null;
  followedUp: boolean;
};

/** 暖心陪伴者本人的资料 */
export type CompanionMe = {
  status: "PENDING" | "ACTIVE" | "RETURNED" | "STOPPED";
  langs: SessionLang[];
  topics: string[];
  intro: string;
  available: boolean;
  reason: "INTRO" | "TOPICS" | "CONDUCT" | null;
};

/** 陪伴者可以领取的帖子；until 只有自己领取的才有 */
export type CompanionPost = {
  id: number;
  kind: PostKind;
  want: PostCard["want"];
  board: Direction;
  lang: SessionLang;
  title: string;
  excerpt: string;
  tags: string[];
  care: Care;
  publishedAt: string;
  hours: number;
  match: boolean;
  until: string | null;
};

/** 结果页点“分享到社区”时带到发帖页的结果卡 */
export type ShareDraft = { kind: "TAROT"; theme: string | null; label: string } | { kind: "QUIZ"; attemptId: number; label: string };

// ---------- 工具 ----------

export function yen(n: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(n);
}

/** 浏览器所在时区（预渲染时为 undefined） */
export function useTimeZone(): string | undefined {
  return useBrowserValue(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export const TOKYO = "Asia/Tokyo";

/** 例如 12月20日(周日) 19:00 */
export function formatSlot(iso: string, locale: string, timeZone: string = TOKYO): string {
  return new Intl.DateTimeFormat(locale, {
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(new Date(iso));
}

export function formatClock(iso: string, locale: string, timeZone: string = TOKYO): string {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(new Date(iso));
}

export function formatDay(iso: string, locale: string, timeZone: string = TOKYO): string {
  return new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", weekday: "short", timeZone }).format(new Date(iso));
}

/** 东京日期 yyyy-mm-dd */
export function tokyoDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TOKYO }).format(new Date(ms));
}

/** 东京某日 0 点对应的 UTC 时刻 */
export function tokyoStartIso(date: string): string {
  return new Date(`${date}T00:00:00+09:00`).toISOString();
}

/** 按步长刷新的当前时间（毫秒，按步长取整）；预渲染时为 null */
export function useNow(step = 1000): number | null {
  const subscribe = useCallback(
    (cb: () => void) => {
      const id = window.setInterval(cb, step);
      return () => window.clearInterval(id);
    },
    [step],
  );
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / step) * step,
    () => null,
  );
}

/** mm:ss */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 当前页面的查询参数（预渲染时为 undefined） */
export function useQuery(): URLSearchParams | undefined {
  const search = useBrowserValue(() => window.location.search);
  return search === undefined ? undefined : new URLSearchParams(search);
}

/** 社区里显示的名字：昵称，或匿名树洞的匿名名（“moon-37” 显示成“月亮旅人 · 37”） */
export function shownName(t: Messages, who: { nickname: string | null; anonName: string | null }): string {
  if (who.nickname) return who.nickname;
  const [key, n] = (who.anonName ?? "moon-0").split("-");
  return t.community.anon.name.replace("{name}", (t.community.anon.names as Record<string, string>)[key] ?? key).replace("{n}", n);
}

export function errorText(t: Messages, e: unknown): string {
  if (e instanceof ApiError) return t.errors[e.code] ?? t.common.error;
  return t.common.error;
}

/** 审核原因代码（自动检查的标记或举报原因）换成当前语言的文字 */
export function reasonText(t: Messages, code: string | null | undefined): string {
  if (!code) return "";
  return (t.community.flags as Record<string, string>)[code] ?? (t.community.report.reasons as Record<string, string>)[code] ?? code;
}

/** 版主可选的处理原因，与服务端的固定列表一致 */
export const MODERATION_REASONS = [
  "CONTACT",
  "LINK",
  "PAYMENT",
  "FORTUNE_SERVICE",
  "IMPERSONATION",
  "PRIVACY",
  "HARASSMENT",
  "OFF_PLATFORM",
  "SPAM",
  "DANGER",
  "OTHER",
] as const;

export function newRequestId(): string {
  return uuid();
}

export type Sales = {sales:boolean; modes:Mode[]; closeSeconds:number};
