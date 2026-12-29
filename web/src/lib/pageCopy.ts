import type { Metadata } from "next";
import { answers } from "@/content/answers";
import { feelingsPage } from "@/content/feelings";
import { articles } from "@/content/japan/articles";
import { love, loveGuides } from "@/content/love";
import { sharedSpreads } from "@/content/spreads";
import { yearText } from "@/content/spreads/year";
import { practice } from "@/content/practice";
import { cards, cardText } from "@/content/tarot";
import { isLocale, type Locale } from "@/i18n/config";
import { discovery } from "@/i18n/discovery";
import { japanCopy } from "@/i18n/japan";
import { legal } from "@/i18n/legal";
import { library } from "@/i18n/library";
import { getMessages } from "@/i18n/messages";
import { pairCopy } from "@/i18n/pair";
import { seo, type SeoPath } from "@/i18n/seo";
import { skyCopy } from "@/i18n/sky";
import { stars } from "@/i18n/stars";
import { tarotCards } from "@/i18n/tarotCards";
import { dateRange, zodiacCopy } from "@/i18n/zodiac";
import { isAnswer } from "@/lib/answers";
import { articlePath, ARTICLES } from "@/lib/japan";
import { isLoveTopic } from "@/lib/love";
import { isPractice } from "@/lib/practice";
import { openLocales } from "@/lib/quizPublic";
import { pageMetadata } from "@/lib/site";
import { twoYears } from "@/lib/skyNow";
import { CARD_CODES, cardPath, spreadGuide, SPREADS } from "@/lib/tarotCards";
import { signIndex } from "@/lib/zodiac";

/** 只在服务端引用：四种语言的文字都在这里，不要带进浏览器 */
type PageCopy = { name: string; title: string; description: string };

/** 公开页面的短名称（站内链接和面包屑用），以及搜索结果里的标题和说明 */
export function pageCopy(locale: Locale, path: string): PageCopy {
  const t = getMessages(locale);
  const own = (name: string): PageCopy => ({ name, ...seo[locale][path as SeoPath] });
  if (isAnswer(path)) return { name: answers[locale][path].name, ...answers[locale][path].search };
  if (isPractice(path)) return { name: practice[locale].pages[path].name, ...practice[locale].pages[path].search };
  const topic = path.startsWith("/love/") ? path.slice("/love/".length) : "";
  if (isLoveTopic(topic)) return { name: love[locale][topic].name, ...loveGuides[locale].topics[topic].search };
  const article = ARTICLES.find(({ slug }) => articlePath(slug) === path);
  if (article) {
    const { name, title, answer } = articles[locale][article.slug];
    return { name, title, description: answer };
  }
  const sign = path.startsWith("/zodiac/") ? signIndex(path.slice("/zodiac/".length)) : -1;
  if (sign >= 0) {
    const name = stars[locale].signs[sign];
    const c = zodiacCopy[locale];
    return { name, title: c.title.replace("{sign}", name).replace("{range}", dateRange(sign, locale)), description: c.description.replaceAll("{sign}", name) };
  }
  const card = CARD_CODES.findIndex((code) => cardPath(code) === path);
  if (card >= 0) {
    const { name, code } = cards[locale][card];
    const c = tarotCards[locale];
    return { name, title: c.title.replace("{name}", name), description: join(locale, cardText[locale][code][0], c.description) };
  }
  const spread = SPREADS.find(({ code }) => spreadGuide(code) === path);
  if (spread) {
    const { title: name, lead } = sharedSpreads[locale].spreads[spread.code];
    if (spread.code === "YEAR") return { name, title: yearText[locale].title, description: yearText[locale].description };
    const c = tarotCards[locale];
    return { name, title: c.spreadTitle.replace("{name}", name).replace("{n}", String(spread.size)), description: join(locale, lead, c.spreadDescription) };
  }
  switch (path) {
    case "": return own(t.tabs.home);
    case "/explore": return own(t.explore.title);
    case "/library": return own(library[locale].title);
    case "/practice": return { name: practice[locale].hub.name, ...practice[locale].hub.search };
    case "/feelings": return { name: feelingsPage[locale].name, ...feelingsPage[locale].search };
    case "/tarot/daily": return own(t.draw.title);
    case "/tarot/guide": return own(stars[locale].guide);
    case "/zodiac": return own(t.zodiac.title);
    case "/sky": return { name: t.sky.today, ...skyCopy[locale].today };
    // 标题里的 {y}、{n} 是今年和明年，由 metadataFor 填
    case "/sky/moon-phases": return skyCopy[locale].phases;
    case "/sky/retrograde": return { name: t.sky.retro, ...skyCopy[locale].retro };
    case "/match": return own(t.match.title);
    case "/chart": return own(discovery[locale].chart);
    case "/numerology": return own(t.numerology.title);
    case "/lot": return own(discovery[locale].lot);
    case "/astro-dice": return own(stars[locale].dice);
    case "/lenormand": return own(t.lenormand.title);
    case "/wheel": return own(t.wheel.title);
    case "/answer-book": return own(t.answerBook.title);
    case "/pair": return own(pairCopy[locale].title);
    case "/japan": return own(japanCopy[locale].title);
    case "/love": return own(discovery[locale].love);
    case "/terms": return { name: legal[locale].terms.title, ...pick(legal[locale].terms) };
    case "/privacy-policy": return { name: legal[locale].privacy.title, ...pick(legal[locale].privacy) };
  }
  throw new Error(`lib/pages.ts 里有 ${path}，但这里没有写它的标题`);
}

/** 两句话接在一起：中文和日文之间不空格 */
const join = (locale: Locale, a: string, b: string) => a + (locale === "en" || locale === "ko" ? " " : "") + b;

const pick = ({ title, description }: { title: string; description: string }) => ({ title, description });

/** 公开页面的 generateMetadata：export const generateMetadata = metadataFor("/zodiac") */
export function metadataFor(path: string) {
  return async ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
    const { locale } = await params;
    if (!isLocale(locale)) return {};
    const { title, description } = pageCopy(locale, path);
    if (!title.includes("{y}")) return pageMetadata(locale, path, title, description, await openLocales(path));
    const [y, n] = await twoYears();
    return pageMetadata(locale, path, title.replace("{y}", String(y)).replace("{n}", String(n)), description);
  };
}
