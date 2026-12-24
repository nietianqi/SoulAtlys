import type { Locale } from "@/i18n/config";
import type { TarotCard, ThemeKey } from "@/lib/types";
import enCards from "../shared/en/tarot.json";
import jaCards from "../shared/ja/tarot.json";
import koCards from "../shared/ko/tarot.json";
import zhCards from "../shared/zh-Hans/tarot.json";
import { text as en } from "./en";
import { feelings as enFeelings } from "./feelings/en";
import { feelings as jaFeelings } from "./feelings/ja";
import { feelings as koFeelings } from "./feelings/ko";
import { feelings as zhFeelings } from "./feelings/zh-Hans";
import { text as ja } from "./ja";
import { text as ko } from "./ko";
import type { CardText, Feelings } from "./types";
import { text as zh } from "./zh-Hans";

/** 一张牌的公开内容：基本牌义来自后端的 tarot.json（pnpm sync 复制），另外是单独成页时补写的 */
export type PublicCard = TarotCard & { question: string; themes: Record<ThemeKey, string> };

/** 只在服务端引用：四种语言加起来有几百 KB，不要带进浏览器 */
export const cards: Record<Locale, PublicCard[]> = { "zh-Hans": zhCards, ja: jaCards, en: enCards, ko: koCards };
export const cardText: Record<Locale, Record<string, CardText>> = { "zh-Hans": zh, ja, en, ko };
export const feelings: Record<Locale, Feelings> = { "zh-Hans": zhFeelings, ja: jaFeelings, en: enFeelings, ko: koFeelings };
