"use client";

import { createContext, use, useContext, useMemo, type ReactNode } from "react";
import type { Locale } from "./config";
import type { Messages } from "./messages";
import { textsReady } from "./shelf";
import { ui } from "./ui";

type I18n = {
  locale: Locale;
  t: Messages;
  /** 给站内路径加上语言前缀，例如 href("/quiz") → "/ja/quiz" */
  href: (path: string) => string;
};

const I18nContext = createContext<I18n | null>(null);

/** texts 是这种语言的文字文件的地址，开发时没有（文字直接在脚本里） */
export function I18nProvider({ locale, texts, children }: { locale: Locale; texts?: string; children: ReactNode }) {
  // 服务端本来就有全部文字。浏览器里等文字到了再接手，这段时间显示的是服务端给的网页，不会闪
  const wait = texts && typeof window !== "undefined" ? textsReady(locale, texts) : null;
  if (wait) use(wait);
  const value = useMemo<I18n>(
    () => ({
      locale,
      t: ui[locale],
      href: (path) => `/${locale}${path === "/" ? "" : path}`,
    }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}

/** 替换文案里的 {name} 占位符 */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`));
}
