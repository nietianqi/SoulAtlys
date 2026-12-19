import type { Locale } from "../config";
import en from "./en";
import ja from "./ja";
import ko from "./ko";
import zh, { type Messages } from "./zh-Hans";

const all: Record<Locale, Messages> = { "zh-Hans": zh, ja, en, ko };

export function getMessages(locale: Locale): Messages {
  return all[locale];
}

export type { Messages };
