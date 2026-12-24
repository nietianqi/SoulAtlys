import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
import { publishedLocales } from "@/lib/pages";

/** 网站地址，例如 https://soulatlys.com。没有配置时不写站点地图，也不写语言对照 */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || null;

/**
 * 同一个页面各语言的网址，给搜索引擎对照用。只列已经发布的语言。
 * 语言都不合适时：首页去 /（会按浏览器语言跳转），其他页面去英文版。
 */
export function languages(path: string, published = publishedLocales(path)): Record<string, string> {
  const urls: Record<string, string> = Object.fromEntries(published.map((l) => [l, `${siteUrl}/${l}${path}`]));
  if (path === "") urls["x-default"] = `${siteUrl}/`;
  else if (published.includes("en")) urls["x-default"] = urls.en;
  return urls;
}

const ogLocale: Record<Locale, string> = { "zh-Hans": "zh_CN", ja: "ja_JP", en: "en_US", ko: "ko_KR" };

/**
 * 页面的标题、说明，以及给搜索引擎和分享卡片看的信息。published 是发布了的语言，测评由复核记录决定，其他页面看 lib/pages.ts。
 * 没有发布的页面只有标题和说明，沿用根布局的“不收录”。
 */
export function pageMetadata(locale: Locale, path: string, title: string, description: string, published = publishedLocales(path)): Metadata {
  if (!published.includes(locale)) return { title: path === "" ? title : `${title} · SoulAtlys`, description };
  const card = cardMetadata(locale, path, title, description);
  return {
    ...card,
    robots: { index: true, follow: true },
    ...(siteUrl && { alternates: { canonical: `${siteUrl}/${locale}${path}`, languages: languages(path, published) } }),
  };
}

/** 标题、说明和分享卡片，不放开收录。分享出去的链接用它，聊天软件里才有标题和图 */
export function cardMetadata(locale: Locale, path: string, title: string, description: string): Metadata {
  const image = { url: `${siteUrl ?? ""}/og.png`, width: 1200, height: 630, alt: "SoulAtlys" };
  return {
    title: path === "" ? title : `${title} · SoulAtlys`,
    description,
    ...(siteUrl && {
      openGraph: { type: "website", siteName: "SoulAtlys", locale: ogLocale[locale], url: `${siteUrl}/${locale}${path}`, title, description, images: [image] },
      twitter: { card: "summary_large_image", title, description, images: [image] },
    }),
  };
}
