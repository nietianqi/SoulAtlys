// 网址里的语言和一级路径。不依赖 React，proxy.ts 和浏览器都会用到。
import { isLocale, type Locale } from "../i18n/config.ts";
import { landingLocale, matchLocale, preferredLanguage } from "../i18n/usual.ts";

/** app/[locale] 下面的一级路径，和文件夹一一对应（routes.test.ts 会核对）。只有写在这里的才会补上语言，其他地址照样是 404 */
export const SECTIONS = [
  "ads", "answer-book", "ask", "astro-dice", "attachment-styles", "bookings", "chart", "comfort", "community", "explore", "feeling-down", "feelings", "growth", "help", "japan", "journal",
  "lenormand", "letting-go", "library", "login", "lot", "love", "match", "me", "my-growth", "notifications", "numerology", "ops", "outlook", "overthinking",
  "pair", "password", "pause", "plan", "portrait", "practice", "privacy", "privacy-policy", "quiz", "reader", "recap", "sky", "someone-to-talk-to", "talk", "tarot",
  "terms", "unlock", "wheel", "work", "zodiac",
] as const;

/** 正在填写或进行中的页面：不显示导航，也不提示换语言，免得误点离开丢了内容 */
export const FOCUSED = /^\/(login|ask(?!\/)|ops|work|journal\/new|community\/new|quiz\/[^/]+\/take|pair\/(take|invite)|talk\/(book|pay|room)|privacy\/close)(\/|$)/;

const COUNTRIES = new Map<string, Locale>([["cn", "zh-Hans"], ["tw", "zh-Hans"], ["hk", "zh-Hans"], ["jp", "ja"], ["kr", "ko"], ["us", "en"], ["uk", "en"], ["gb", "en"]]);

/**
 * 开头不是 /ja、/en 这类语言的网址该去哪里；返回 null 就是没有这个页面。
 * 语言写法不同的（/zh-CN/tarot、/jp/love、/EN）换成正确的写法，固定去同一个地方；
 * 没写语言的（/tarot/daily）按 landingLocale 选，和打开 / 时一样，每个人可能不同。
 */
export function localizedPath(pathname: string, saved: string | null | undefined, acceptLanguage: string | null | undefined): { to: string; fixed: boolean } | null {
  const [, first = "", ...rest] = pathname.split("/");
  if (isLocale(first)) return null;
  const named = matchLocale([first]) ?? COUNTRIES.get(first.toLowerCase());
  if (named) return { to: ["", named, ...rest].join("/").replace(/\/+$/, ""), fixed: true };
  if (!(SECTIONS as readonly string[]).includes(first)) return null;
  return { to: `/${landingLocale(saved, acceptLanguage)}${pathname.replace(/\/+$/, "")}`, fixed: false };
}

/**
 * 打开的页面和用户常用的语言不一样时，要提示换成哪种语言；null 就是不用提示。
 * 自己选过的优先，其次是浏览器语言；浏览器语言都不支持的不提示，因为换成英文也不一定更好懂。
 */
export function offeredLocale(page: Locale, saved: Locale | null, languages: readonly string[], language?: string): Locale | null {
  const usual = saved ?? preferredLanguage(languages, language);
  return usual && usual !== page ? usual : null;
}
