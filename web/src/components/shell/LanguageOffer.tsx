"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { useBrowserValue } from "@/lib/hooks";
import { FOCUSED, offeredLocale } from "@/lib/routes";
import { useSession } from "@/lib/session";
import { savedLocale, switchLocale } from "@/lib/usualLocale";

/** 用要换成的那种语言写，看不懂当前页面的人才看得懂 */
const COPY: Record<Locale, { text: string; go: string; close: string }> = {
  "zh-Hans": { text: "这个页面有简体中文版", go: "看中文版", close: "关闭" },
  ja: { text: "このページは日本語でも読めます", go: "日本語で見る", close: "閉じる" },
  en: { text: "This page is also in English", go: "View in English", close: "Close" },
  ko: { text: "이 페이지는 한국어로도 볼 수 있어요", go: "한국어로 보기", close: "닫기" },
};

/** 在这种语言的页面里点过关闭，以后不再问。不用 sa. 开头，退出登录时不清 */
const KEY = "languageKept";
const kept = (): string[] => {
  try {
    return (localStorage.getItem(KEY) ?? "").split(",");
  } catch {
    return [];
  }
};

/**
 * 从搜索结果或别人分享的链接进来，页面的语言和自己常用的不一样时，在底部问一句要不要换。
 * 不自动跳走：网址写了哪种语言就显示哪种，搜索引擎和分享的人看到的才一致。只在进来的第一页问，点开别的页面就收起。
 */
export function LanguageOffer() {
  const { locale } = useI18n();
  const { user } = useSession();
  const pathname = usePathname();
  const [landed] = useState(pathname);
  const [closed, close] = useState(false);
  const offer = useBrowserValue(() =>
    /bot|crawl|spider|slurp|yeti|headless/i.test(navigator.userAgent) || kept().includes(locale) ? null : offeredLocale(locale, savedLocale(), navigator.languages ?? [], navigator.language));
  const rest = pathname.replace(`/${locale}`, "");
  const visible = !!offer && !closed && pathname === landed && !FOCUSED.test(rest);
  // 开始填表或练习后收起提示，避免点到换语言、重载整页丢失进度。
  useEffect(() => {
    if (!visible) return;
    const dismiss = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("main input,main textarea,main select,main button,main [contenteditable]")) close(true);
    };
    document.addEventListener("focusin", dismiss);
    document.addEventListener("click", dismiss);
    return () => {
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("click", dismiss);
    };
  }, [visible]);
  if (!offer || !visible) return null;
  const c = COPY[offer];

  function keep() {
    close(true);
    try {
      localStorage.setItem(KEY, [...new Set([...kept(), locale])].filter(Boolean).join(","));
    } catch {
      // 存不了就下次再问
    }
  }

  return (
    <div lang={offer} role="region" aria-label={c.text}
      className="language-offer glass-strong fixed inset-x-3 z-40 mx-auto flex max-w-[400px] items-center gap-2 rounded-[22px] py-2 pl-4 pr-1.5 shadow-[var(--glass-shadow)]">
      <span className="min-w-0 flex-1 text-[14px] leading-5 [&:lang(ko)]:break-keep">{c.text}</span>
      <button type="button" className="min-h-11 shrink-0 rounded-full bg-[var(--chip-on)] px-4 text-[14px] font-semibold text-tab"
        onClick={() => void switchLocale(offer, !!user, `/${offer}${rest}${window.location.search}${window.location.hash}`)}>{c.go}</button>
      <button type="button" aria-label={c.close} onClick={keep} className="flex size-11 shrink-0 items-center justify-center text-muted"><Icon name="close" size={16} /></button>
    </div>
  );
}
