import type { Locale } from "../../i18n/config.ts";
import { en } from "./en.ts";
import { ja } from "./ja.ts";
import { ko } from "./ko.ts";
import type { SignText } from "./types.ts";
import { zhHans } from "./zh-Hans.ts";

/** 十二星座页的正文，顺序是白羊座到双鱼座。只在服务端引用，不进浏览器的脚本包 */
export const signTexts: Record<Locale, SignText[]> = { "zh-Hans": zhHans, ja, en, ko };
