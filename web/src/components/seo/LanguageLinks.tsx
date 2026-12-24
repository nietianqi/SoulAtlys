"use client";

import type { MouseEvent } from "react";
import { localeNames, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { useSession } from "@/lib/session";
import { switchLocale } from "@/lib/usualLocale";

/** 同一个页面的其他语言版本。从搜索结果进来、语言不对的人可以直接换，搜索引擎也靠这些链接找到其他语言 */
export function LanguageLinks({ path, locales }: { path: string; locales: readonly Locale[] }) {
  const { locale, t } = useI18n();
  const { user } = useSession();
  const go = (event: MouseEvent<HTMLAnchorElement>, next: Locale) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return; // 在新标签页打开，只是看看
    event.preventDefault();
    void switchLocale(next, !!user, event.currentTarget.href);
  };
  return (
    <nav aria-label={t.me.language} className="flex flex-wrap justify-center gap-x-6 text-[13px] text-muted">
      {locales
        .filter((l) => l !== locale)
        .map((l) => (
          <a key={l} href={`/${l}${path}`} lang={l} hrefLang={l} onClick={(e) => go(e, l)} className="flex min-h-11 items-center">
            {localeNames[l]}
          </a>
        ))}
    </nav>
  );
}
