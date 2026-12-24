import type { Locale } from "@/i18n/config";
import en from "../shared/en/spreads.json";
import ja from "../shared/ja/spreads.json";
import ko from "../shared/ko/spreads.json";
import zh from "../shared/zh-Hans/spreads.json";

export { spreadText } from "./text";

type Shared = {
  spreads: Record<string, { title: string; lead: string; positions: { name: string; ask: string }[]; close: string }>;
  combo: { numbers: string[] };
};

/** 牌阵的位置和提问，来自后端的 spreads.json（pnpm sync 复制）。只在服务端引用 */
export const sharedSpreads: Record<Locale, Shared> = { "zh-Hans": zh, ja, en, ko };
