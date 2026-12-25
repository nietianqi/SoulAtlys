import type { Locale } from "../../i18n/config.ts";

export type WheelPresets = { label: string; sets: readonly (readonly [name: string, options: readonly string[]])[] };

/** 转盘的现成选项。每组 2 到 6 个；盘面上最多显示 6 个字，尽量写短 */
export const wheelPresets: Record<Locale, WheelPresets> = {
  "zh-Hans": {
    label: "现成的选项",
    sets: [
      ["今天吃什么", ["火锅", "盖饭", "面条", "寿司", "汉堡", "沙拉"]],
      ["喝什么", ["奶茶", "咖啡", "果汁", "热茶", "气泡水", "白开水"]],
      ["周末做什么", ["看电影", "逛公园", "逛书店", "做顿好的", "睡懒觉", "找朋友"]],
      ["要不要", ["要", "不要", "再等等"]],
    ],
  },
  ja: {
    label: "すぐ使える選択肢",
    sets: [
      ["今日のごはん", ["ラーメン", "カレー", "寿司", "パスタ", "定食", "うどん"]],
      ["飲みもの", ["コーヒー", "紅茶", "緑茶", "ジュース", "炭酸水", "ココア"]],
      ["週末の予定", ["映画", "散歩", "カフェ", "本屋", "昼寝", "料理"]],
      ["する？しない？", ["する", "しない", "また今度"]],
    ],
  },
  en: {
    label: "Ready-made options",
    sets: [
      ["What to eat", ["Pizza", "Sushi", "Tacos", "Curry", "Salad", "Ramen"]],
      ["What to drink", ["Coffee", "Tea", "Juice", "Boba", "Cocoa", "Water"]],
      ["This weekend", ["Movie", "Walk", "Café", "Books", "Nap", "Cook"]],
      ["Yes or no", ["Yes", "No", "Later"]],
    ],
  },
  ko: {
    label: "바로 쓰는 선택지",
    sets: [
      ["점심 메뉴", ["김밥", "비빔밥", "라면", "돈까스", "국밥", "샐러드"]],
      ["마실 것", ["커피", "녹차", "주스", "버블티", "코코아", "탄산수"]],
      ["주말에 뭐 하지", ["영화", "산책", "카페", "서점", "낮잠", "요리"]],
      ["할까 말까", ["하기", "말기", "나중에"]],
    ],
  },
};
