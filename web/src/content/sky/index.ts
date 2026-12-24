import type { Locale } from "../../i18n/config.ts";
import { en } from "./en.ts";
import { ja } from "./ja.ts";
import { ko } from "./ko.ts";
import type { SkyText } from "./types.ts";
import { zhHans } from "./zh-Hans.ts";

/** 天象页和星座页的本周运势用的文字。只在服务端引用，不进浏览器的脚本包 */
export const skyTexts: Record<Locale, SkyText> = { "zh-Hans": zhHans, ja, en, ko };
