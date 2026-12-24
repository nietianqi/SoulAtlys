import type { MetadataRoute } from "next";
import { PUBLIC_PAGES } from "@/lib/pages";
import { openLocales, quizLocales } from "@/lib/quizPublic";
import { QUIZ_SLUGS } from "@/lib/quizSlugs";
import { languages, siteUrl } from "@/lib/site";

/**
 * 站点地图：和页面里的收录标记、语言对照用同一份清单（lib/pages.ts）。没有真实的修改时间，所以不写。
 * 测评（包括双人的）另外算：哪种语言有真人复核记录就列哪种，撤掉复核或下线后几分钟内会从这里消失。
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteUrl) return [];
  const quizzes = await Promise.all(QUIZ_SLUGS.map(async (slug) => ({ path: `/quiz/${slug}`, on: await quizLocales(slug) })));
  const pages = await Promise.all(PUBLIC_PAGES.map(async ({ path }) => ({ path, on: await openLocales(path) })));
  return [...pages, ...quizzes].flatMap(({ path, on }) =>
    on.map((l) => ({ url: `${siteUrl}/${l}${path}`, alternates: { languages: languages(path, on) } })),
  );
}
