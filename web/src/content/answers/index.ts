import type { Locale } from "@/i18n/config";
import type { Answers } from "@/lib/answers";
import { answers as en } from "./en";
import { answers as ja } from "./ja";
import { answers as ko } from "./ko";
import { answers as zh } from "./zh-Hans";

/** 整页回答一个问题的正文。只在服务端引用，四种语言的文字不会一起发到浏览器 */
export const answers: Record<Locale, Answers> = { "zh-Hans": zh, ja, en, ko };
