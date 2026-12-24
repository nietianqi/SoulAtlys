export const locales = ["zh-Hans", "ja", "en", "ko"] as const;
export type Locale = (typeof locales)[number];
/** 用户没选过、浏览器语言又都不支持时用的语言 */
export const defaultLocale: Locale = "en";

export const localeNames: Record<Locale, string> = {
  "zh-Hans": "简体中文",
  ja: "日本語",
  en: "English",
  ko: "한국어",
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
