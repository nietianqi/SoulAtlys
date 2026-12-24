import type { Locale } from "@/i18n/config";
import type { ArticleTexts } from "@/lib/japan";
import { articles as en } from "./en";
import { articles as ja } from "./ja";
import { articles as ko } from "./ko";
import { articles as zh } from "./zh-Hans";

/** 只在服务端页面里用，四种语言的正文不会一起发到浏览器 */
export const articles: Record<Locale, ArticleTexts> = { "zh-Hans": zh, ja, en, ko };
