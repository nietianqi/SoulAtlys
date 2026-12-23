import type { Metadata } from "next";
import { locales, type Locale } from "@/i18n/config";

/** 网站地址，例如 https://soulatlys.com。没有配置时不写站点地图，也不写语言对照 */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || null;

export function languages(path: string): Record<string, string> {
  return Object.fromEntries(locales.map((l) => [l, `${siteUrl}/${l}${path}`]));
}

/** 不登录也能看的页面的标题、说明，以及四种语言之间的对照（给搜索引擎看） */
export function pageMetadata(locale: Locale, path: string, title: string, description: string): Metadata {
  return {
    title: `${title} · SoulAtlys`,
    description,
    ...(siteUrl && { alternates: { canonical: `${siteUrl}/${locale}${path}`, languages: languages(path) } }),
  };
}
