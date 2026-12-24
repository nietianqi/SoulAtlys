import type { Locale } from "./config";
import en from "./messages/en";
import ja from "./messages/ja";
import ko from "./messages/ko";
import zh, { type Messages } from "./messages/zh-Hans";

/** 各页共用的界面文字 */
export const ui: Record<Locale, Messages> = { "zh-Hans": zh, ja, en, ko };
