import type { Locale } from "@/i18n/config";
import type { LoveTopics } from "@/lib/love";
import { topics as en } from "./en";
import { topics as ja } from "./ja";
import { topics as ko } from "./ko";
import { topics as zh } from "./zh-Hans";

/** 只在服务端页面里用，四种语言的正文不会一起发到浏览器 */
export const love: Record<Locale, LoveTopics> = { "zh-Hans": zh, ja, en, ko };
