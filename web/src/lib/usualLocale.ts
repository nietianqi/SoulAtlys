"use client";

import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { LOCALE_COOKIE, preferredLanguage } from "@/i18n/usual";
import { api } from "@/lib/api";

const YEAR = 365 * 24 * 60 * 60;

/** 这个浏览器里用户自己选过的语言；没有切换过就是 null */
export function savedLocale(): Locale | null {
  const pair = document.cookie.split("; ").find((c) => c.startsWith(`${LOCALE_COOKIE}=`));
  const value = pair?.slice(LOCALE_COOKIE.length + 1) ?? "";
  return isLocale(value) ? value : null;
}

/** 只在用户自己切换语言时调用，打开别人分享的链接不算 */
export function saveLocale(locale: Locale | null) {
  document.cookie = `${LOCALE_COOKIE}=${locale ?? ""}; Path=/; Max-Age=${locale ? YEAR : 0}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

/**
 * 用户自己切换语言：选择存到浏览器，登录了也存进账号（通知邮件用它）。没存进账号也照样切换。
 * 整页重新加载，让根布局（html lang、标题、主题脚本）按新语言重新输出。
 */
export async function switchLocale(next: Locale, loggedIn: boolean, url: string, auto = false) {
  saveLocale(auto ? null : next);
  if (loggedIn) await api("/me/locale", { method: "PUT", body: { locale: next } }).catch(() => undefined);
  window.location.assign(url);
}

/** 用户平时用的语言，注册时存进账号，决定通知邮件用哪种语言。和当前网址的语言可能不同 */
export function usualLocale(): Locale {
  return savedLocale() ?? browserLocale();
}

export function browserLocale(): Locale {
  return preferredLanguage(navigator.languages, navigator.language) ?? defaultLocale;
}
