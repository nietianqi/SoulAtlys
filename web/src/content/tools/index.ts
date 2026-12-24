import type { Locale } from "@/i18n/config";
import type { ToolGuides } from "@/lib/tools";
import enCards from "../shared/en/lenormand.json";
import enLots from "../shared/en/lots.json";
import enMatch from "../shared/en/match.json";
import enNumbers from "../shared/en/numerology.json";
import jaCards from "../shared/ja/lenormand.json";
import jaLots from "../shared/ja/lots.json";
import jaMatch from "../shared/ja/match.json";
import jaNumbers from "../shared/ja/numerology.json";
import koCards from "../shared/ko/lenormand.json";
import koLots from "../shared/ko/lots.json";
import koMatch from "../shared/ko/match.json";
import koNumbers from "../shared/ko/numerology.json";
import zhCards from "../shared/zh-Hans/lenormand.json";
import zhLots from "../shared/zh-Hans/lots.json";
import zhMatch from "../shared/zh-Hans/match.json";
import zhNumbers from "../shared/zh-Hans/numerology.json";
import { guides as en } from "./en";
import { guides as ja } from "./ja";
import { guides as ko } from "./ko";
import { guides as zh } from "./zh-Hans";

/** 工具页下面的说明。只在服务端引用，文字不带进浏览器的脚本 */
export const toolGuides: Record<Locale, ToolGuides> = { "zh-Hans": zh, ja, en, ko };

/** 对照表和一览用的内容，来自后端的内容库（pnpm sync 复制） */
export const library: Record<Locale, { lenormand: typeof zhCards; lots: typeof zhLots; numbers: typeof zhNumbers; match: typeof zhMatch }> = {
  "zh-Hans": { lenormand: zhCards, lots: zhLots, numbers: zhNumbers, match: zhMatch },
  ja: { lenormand: jaCards, lots: jaLots, numbers: jaNumbers, match: jaMatch },
  en: { lenormand: enCards, lots: enLots, numbers: enNumbers, match: enMatch },
  ko: { lenormand: koCards, lots: koLots, numbers: koNumbers, match: koMatch },
};
