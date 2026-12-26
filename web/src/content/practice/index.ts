import type { Locale } from "@/i18n/config";
import type { PracticeText } from "@/lib/practice";
import { practice as en } from "./en";
import { practice as ja } from "./ja";
import { practice as ko } from "./ko";
import { practice as zh } from "./zh-Hans";

/** 自助练习的正文。只在服务端引用，练习用到的几句由页面传给浏览器，四种语言的文字不会一起发过去 */
export const practice: Record<Locale, PracticeText> = { "zh-Hans": zh, ja, en, ko };
