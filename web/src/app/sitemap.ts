import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { LOVE_TOPICS } from "@/lib/love";
import { languages, siteUrl } from "@/lib/site";

const paths = ["", "/explore", "/love", ...LOVE_TOPICS.map((t) => `/love/${t}`), "/japan", "/pair", "/tarot/guide", "/zodiac", "/terms", "/privacy-policy"];

/** 站点地图：只列不登录也能看的页面 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl) return [];
  return paths.flatMap((path) => locales.map((l) => ({ url: `${siteUrl}/${l}${path}`, alternates: { languages: languages(path) } })));
}
