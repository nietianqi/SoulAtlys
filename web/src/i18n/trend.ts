import type { Locale } from "./config";

type Copy = { title: string; days: string; all: string; nth: string; few: string; scale: string; choice: string; note: string; };

/** 测评历史里的变化图 */
export const trendCopy: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "多次作答的变化",
    days: "近 {n} 天",
    all: "全部",
    nth: "第 {n} 次，共 {all} 次",
    few: "这段时间里不到两次，换一个范围看看。",
    scale: "每项 1–5 分，中间的色带是居中的范围。",
    choice: "数字是选了这种做法的次数。",
    note: "每个点是一次作答，按先后排列。上下浮动很常见，不代表变好或变差。题目换过版本的不放在一起。",
  },
  ja: {
    title: "回答の変化",
    days: "この{n}日",
    all: "すべて",
    nth: "{all}回のうち{n}回目",
    few: "この期間は2回未満です。別の期間を選んでください。",
    scale: "各項目は1〜5点で、中央の帯は中間の範囲です。",
    choice: "数字は、そのやり方を選んだ回数です。",
    note: "点は1回の回答で、古い順に並びます。上下するのはよくあることで、よくなった、悪くなったという意味ではありません。設問の版が違う回は一緒にしません。",
  },
  en: {
    title: "How your answers changed",
    days: "Last {n} days",
    all: "All",
    nth: "{n} of {all}",
    few: "Fewer than two in this period. Try another range.",
    scale: "Each item is scored 1–5. The band marks the middle range.",
    choice: "The number is how often you chose that way.",
    note: "Each point is one attempt, in order. Ups and downs are common and don't mean better or worse. Attempts with a different version of the questions are left out.",
  },
  ko: {
    title: "답변의 변화",
    days: "최근 {n}일",
    all: "전체",
    nth: "{all}번 중 {n}번째",
    few: "이 기간에는 두 번이 안 돼요. 다른 기간을 골라 보세요.",
    scale: "항목마다 1–5점이고, 가운데 띠는 중간 범위예요.",
    choice: "숫자는 그 방식을 고른 횟수예요.",
    note: "점 하나가 한 번의 답변이고, 순서대로 놓여 있어요. 오르내리는 건 흔한 일이고 좋아지거나 나빠졌다는 뜻이 아니에요. 문항 버전이 다른 답변은 함께 놓지 않아요.",
  },
};
