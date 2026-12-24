// 哪些页面让搜索引擎收录，只看这一份清单。不依赖 React，可以在 Node 里直接测试。
// 没有写在这里的页面一律不收录（见 [locale]/layout.tsx），也不进站点地图。
import { locales, type Locale } from "../i18n/config.ts";
import { draft } from "../i18n/legal/facts.ts";
import { articlePath, ARTICLES } from "./japan.ts";
import { LOVE_TOPICS } from "./love.ts";
import { features } from "./stage.ts";
import { CARD_CODES, cardPath, spreadGuide, SPREADS } from "./tarotCards.ts";
import { SIGN_SLUGS } from "./zodiac.ts";

export type PublicPage = {
  /** 不带语言前缀；首页是空字符串 */
  path: string;
  /** 上一级，用来写面包屑；不写就直接在首页下面 */
  parent?: string;
  /** 开放阶段没到、内容还没定稿时为 false，和没写进清单一样处理 */
  open?: boolean;
  /** 只有部分语言可以发布时写在这里；不写就是四种语言都发布 */
  locales?: readonly Locale[];
  /** 写着测评代码的页面，能不能收录由后端的复核记录决定，和其他测评一样。真正的语言看 quizPublic.ts 的 openLocales */
  review?: string;
};

const explore = "/explore";
const batch2 = features.divinationBatch2;
/** 牌页、牌阵说明、星座页、天象页和在日生活文章四种语言都能打开，先只让搜索引擎收录日语版（SEO.md：一个市场一个市场来）。要放开就在这里加语言 */
const japanFirst: readonly Locale[] = ["ja"];

/**
 * 能写进来的条件：不登录就能看，内容和个人无关，第一次返回的网页里就有说明文字。
 * 答题、结果、日记、社区、聊天、预约、支付和后台都不能写进来。
 */
export const PUBLIC_PAGES: readonly PublicPage[] = [
  { path: "" },
  { path: explore },
  { path: "/library" },
  { path: "/tarot/daily", parent: explore },
  { path: "/tarot/guide", parent: explore },
  ...CARD_CODES.map((code) => ({ path: cardPath(code), parent: "/tarot/guide", locales: japanFirst })),
  ...SPREADS.map(({ code }) => ({ path: spreadGuide(code), parent: "/tarot/guide", open: features.membership, locales: japanFirst })),
  { path: "/zodiac", parent: explore },
  ...SIGN_SLUGS.map((sign) => ({ path: `/zodiac/${sign}`, parent: "/zodiac", locales: japanFirst })),
  { path: "/sky", parent: explore, locales: japanFirst },
  { path: "/sky/moon-phases", parent: "/sky", locales: japanFirst },
  { path: "/sky/retrograde", parent: "/sky", locales: japanFirst },
  { path: "/match", parent: explore, open: batch2 },
  { path: "/numerology", parent: explore },
  { path: "/lot", parent: explore, open: batch2 },
  { path: "/astro-dice", parent: explore },
  { path: "/wheel", parent: explore },
  { path: "/pair", parent: explore, review: "pair" },
  { path: "/japan", parent: explore },
  ...ARTICLES.map(({ slug }) => ({ path: articlePath(slug), parent: "/japan", locales: japanFirst })),
  { path: "/love", parent: explore, open: batch2 },
  ...LOVE_TOPICS.map((topic) => ({ path: `/love/${topic}`, parent: "/love", open: batch2 })),
  // 条款和隐私政策还有待填的内容时不收录，填完（facts.ts 的 draft 改成 false）就自动放开
  { path: "/terms", open: !draft },
  { path: "/privacy-policy", open: !draft },
];

/** 知识库页的分类。清单里的每一页都要能从这里走到：写在这里，或者上一级写在这里 */
export type Group = "cards" | "sky" | "love" | "japan" | "assess" | "site";
export const DIRECTORY: readonly { key: Group; paths: readonly string[] }[] = [
  { key: "cards", paths: ["/tarot/daily", "/tarot/guide", "/numerology", "/lot", "/astro-dice", "/wheel"] },
  { key: "sky", paths: ["/zodiac", "/sky", "/sky/moon-phases", "/sky/retrograde", "/match"] },
  { key: "love", paths: ["/love"] },
  { key: "japan", paths: ["/japan"] },
  // 测评由复核记录决定列不列，/pair 也是
  { key: "assess", paths: ["/pair"] },
  { key: "site", paths: ["/terms", "/privacy-policy"] },
];

/** 直接在这个页面下面的公开页面 */
export const below = (path: string): string[] => PUBLIC_PAGES.filter((p) => p.parent === path).map((p) => p.path);

/** 这个页面目前发布了哪些语言；空数组就是不收录。由复核记录决定的页面在这里一律算没有发布 */
export function publishedLocales(path: string): readonly Locale[] {
  const page = PUBLIC_PAGES.find((p) => p.path === path);
  return page && page.open !== false && !page.review ? (page.locales ?? locales) : [];
}

export function isPublished(path: string, locale: Locale): boolean {
  return publishedLocales(path).includes(locale);
}

/** 从首页下面一级到这个页面，中间经过哪些页面（包括它自己，不包括首页） */
export function trail(path: string): string[] {
  const out: string[] = [];
  for (let at: string | undefined = path; at; at = PUBLIC_PAGES.find((p) => p.path === at)?.parent) out.unshift(at);
  return out;
}
