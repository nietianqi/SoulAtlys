import type { Locale } from "../config";
import { ui } from "../ui";
import type { Messages } from "./zh-Hans";

/** 服务端取界面文字用。网页脚本里用 useI18n().t */
export function getMessages(locale: Locale): Messages {
  return ui[locale];
}

export type { Messages };
