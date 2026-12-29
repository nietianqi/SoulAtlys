import type { Locale } from "@/i18n/config";
import type { FeelingsPage, FeelingWords } from "@/lib/feelings";
import { page as en } from "./page/en";
import { page as ja } from "./page/ja";
import { page as ko } from "./page/ko";
import { page as zh } from "./page/zh-Hans";
import { words as enWords } from "./words/en";
import { words as jaWords } from "./words/ja";
import { words as koWords } from "./words/ko";
import { words as zhWords } from "./words/zh-Hans";

/** 情绪词表那一页的正文和词。只在服务端引用；写心事时用的词表由 JournalWords 按语言另外下载 */
export const feelingsPage: Record<Locale, FeelingsPage> = { "zh-Hans": zh, ja, en, ko };
export const feelingWords: Record<Locale, FeelingWords> = { "zh-Hans": zhWords, ja: jaWords, en: enWords, ko: koWords };
