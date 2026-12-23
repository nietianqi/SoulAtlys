import type { Locale } from "../config";
import en from "./en";
import ja from "./ja";
import ko from "./ko";
import type { Legal } from "./types";
import zh from "./zh-Hans";

/** 只在服务端的页面里引用，正文不进浏览器的脚本包 */
export const legal: Record<Locale, Legal> = { "zh-Hans": zh, ja, en, ko };
