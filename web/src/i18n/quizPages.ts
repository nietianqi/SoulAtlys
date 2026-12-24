import type { Locale } from "./config.ts";

/** 测评介绍页的标题，以及结果说明页的文字。只在服务端引用 */
type Copy = {
  title: string;
  minutes: string;
  outcomeTitle: string;
  from: string;
  meaning: string;
  notType: string;
  others: string;
  self: string;
  start: string;
  failed: string;
};

export const quizPages: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "{title}：{n} 题免费自测",
    minutes: "共 {n} 题，约 {m} 分钟。",
    outcomeTitle: "{name}是什么意思：{quiz}",
    from: "「{quiz}」的一种结果",
    meaning: "这个结果在说什么",
    notType: "它不是性格类型，只说明这一次作答偏向哪边。换个时期、换个相处的人，结果可能不同。",
    others: "其他结果",
    self: "想看看自己的情况？",
    start: "自己也做一次，共 {n} 题",
    failed: "内容暂时打不开，请稍后再试。",
  },
  ja: {
    title: "{title}｜{n}問の無料セルフチェック",
    minutes: "全{n}問、約{m}分です。",
    outcomeTitle: "「{name}」の意味｜{quiz}",
    from: "「{quiz}」の結果のひとつ",
    meaning: "この結果が伝えること",
    notType: "性格のタイプ分けではありません。今回の回答がどちらに寄っていたかを示すもので、時期や相手によって変わることがあります。",
    others: "ほかの結果",
    self: "自分の場合も見てみませんか？",
    start: "自分でもやってみる（全{n}問）",
    failed: "いま内容を表示できません。少し時間をおいてお試しください。",
  },
  en: {
    title: "{title}: Free {n}-Question Self-Check",
    minutes: "{n} questions, about {m} minutes.",
    outcomeTitle: "What “{name}” Means: {quiz}",
    from: "One result from “{quiz}”",
    meaning: "What this result says",
    notType: "This is not a personality type. It only shows which way one set of answers leaned, and it can change with time and with the people involved.",
    others: "Other results",
    self: "Curious about your own?",
    start: "Take it yourself: {n} questions",
    failed: "We can't show this right now. Please try again in a while.",
  },
  ko: {
    title: "{title} | {n}문항 무료 셀프 체크",
    minutes: "모두 {n}문항, 약 {m}분이에요.",
    outcomeTitle: "‘{name}’의 의미 | {quiz}",
    from: "‘{quiz}’의 결과 중 하나",
    meaning: "이 결과가 말하는 것",
    notType: "성격 유형을 나누는 결과가 아니에요. 이번 답이 어느 쪽에 가까웠는지 보여 줄 뿐이고, 시기나 상대에 따라 달라질 수 있어요.",
    others: "다른 결과",
    self: "내 경우도 궁금한가요?",
    start: "나도 해 보기, 모두 {n}문항",
    failed: "지금은 내용을 보여 드릴 수 없어요. 잠시 뒤에 다시 시도해 주세요.",
  },
};
