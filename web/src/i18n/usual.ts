import { defaultLocale, isLocale, type Locale } from "./config.ts";

/** 用户自己选的语言存在这个 Cookie 里。用 Cookie 而不是本地存储，是因为打开 / 时由服务器决定去哪 */
export const LOCALE_COOKIE = "sa.locale";

/** 按顺序找第一个我们支持的语言。地区和写法不管：zh-TW、zh-Hant 也算中文，en-GB 也算英文 */
export function matchLocale(tags: readonly string[]): Locale | null {
  for (const tag of tags) {
    const primary = tag.trim().toLowerCase().split(/[-_]/)[0];
    if (primary === "zh") return "zh-Hans";
    if (isLocale(primary)) return primary;
  }
  return null;
}

/** 解析浏览器发来的 Accept-Language，按 q 从高到低排；q=0 是“不要这种”，去掉 */
export function acceptedTags(header: string | null | undefined): string[] {
  return (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.split(";").map((s) => s.trim());
      const q = params.find((p) => /^q=/i.test(p));
      const weight = q ? Number(q.slice(2)) : 1;
      return { tag, weight: Number.isFinite(weight) ? weight : 0 };
    })
    .filter((x) => x.tag && x.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((x) => x.tag);
}

/**
 * 打开 / 时去哪种语言：自己选过的照选的来；没选过就按浏览器的语言顺序；都不支持时用英文。
 * 网址里已经写了语言的（/ja/…）不经过这里，照网址显示，也不会记成用户的选择。
 */
export function landingLocale(saved: string | null | undefined, acceptLanguage: string | null | undefined): Locale {
  if (saved && isLocale(saved)) return saved;
  return matchLocale(acceptedTags(acceptLanguage)) ?? defaultLocale;
}
