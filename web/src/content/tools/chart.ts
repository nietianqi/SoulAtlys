import type { Locale } from "../../i18n/config.ts";

/** cities 和 lib/birth.ts 的 places 顺序一致；big 是太阳、月亮、上升各说什么 */
export type ChartWords = { big: string; rising: string; mc: string; about: readonly [sun: string, moon: string, rising: string]; cities: readonly string[] };

export const chartWords: Record<Locale, ChartWords> = {
  "zh-Hans": {
    big: "先看这三个",
    rising: "上升",
    mc: "天顶",
    about: ["想成为的样子", "情绪和安全感", "给人的第一印象"],
    cities: ["东京", "大阪", "札幌", "名古屋", "福冈", "北京", "上海", "广州", "成都", "武汉", "西安", "沈阳", "香港", "台北", "首尔", "釜山", "新加坡", "伦敦", "巴黎", "纽约", "芝加哥", "洛杉矶", "多伦多", "温哥华", "悉尼"],
  },
  ja: {
    big: "まずはこの3つ",
    rising: "アセンダント",
    mc: "MC",
    about: ["なりたい自分", "気持ちと安心感", "人から見た第一印象"],
    cities: ["東京", "大阪", "札幌", "名古屋", "福岡", "北京", "上海", "広州", "成都", "武漢", "西安", "瀋陽", "香港", "台北", "ソウル", "釜山", "シンガポール", "ロンドン", "パリ", "ニューヨーク", "シカゴ", "ロサンゼルス", "トロント", "バンクーバー", "シドニー"],
  },
  en: {
    big: "Your big three",
    rising: "Rising",
    mc: "Midheaven",
    about: ["who you want to be", "feelings and safety", "the first impression you give"],
    cities: ["Tokyo", "Osaka", "Sapporo", "Nagoya", "Fukuoka", "Beijing", "Shanghai", "Guangzhou", "Chengdu", "Wuhan", "Xi'an", "Shenyang", "Hong Kong", "Taipei", "Seoul", "Busan", "Singapore", "London", "Paris", "New York", "Chicago", "Los Angeles", "Toronto", "Vancouver", "Sydney"],
  },
  ko: {
    big: "먼저 이 세 가지",
    rising: "상승궁",
    mc: "MC",
    about: ["되고 싶은 나", "감정과 안정감", "남에게 주는 첫인상"],
    cities: ["도쿄", "오사카", "삿포로", "나고야", "후쿠오카", "베이징", "상하이", "광저우", "청두", "우한", "시안", "선양", "홍콩", "타이베이", "서울", "부산", "싱가포르", "런던", "파리", "뉴욕", "시카고", "로스앤젤레스", "토론토", "밴쿠버", "시드니"],
  },
};
