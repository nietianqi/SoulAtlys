import type { Locale } from "@/i18n/config";
import { LOVE_GUIDES, type LoveGuide, type LoveGuides, type LoveTopic, type LoveTopics } from "@/lib/love";
import { topics as en } from "./en";
import { guides as enGuides } from "./guides/en";
import { guides as jaGuides } from "./guides/ja";
import { guides as koGuides } from "./guides/ko";
import { guides as zhGuides } from "./guides/zh-Hans";
import { topics as ja } from "./ja";
import { topics as ko } from "./ko";
import { topics as zh } from "./zh-Hans";

/** 只在服务端页面里用，四种语言的正文不会一起发到浏览器 */
export const love: Record<Locale, LoveTopics> = { "zh-Hans": zh, ja, en, ko };
export const loveGuides: Record<Locale, LoveGuides> = { "zh-Hans": zhGuides, ja: jaGuides, en: enGuides, ko: koGuides };

/** 这个专题按搜索问题写的开头，没有写就是 undefined */
export const loveGuide = (locale: Locale, topic: LoveTopic): LoveGuide | undefined =>
  (LOVE_GUIDES as readonly LoveTopic[]).includes(topic) ? loveGuides[locale].topics[topic as (typeof LOVE_GUIDES)[number]] : undefined;
