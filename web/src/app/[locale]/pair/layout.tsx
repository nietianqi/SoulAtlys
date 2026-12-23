import type { Metadata } from "next";
import { Suspense } from "react";
import { isLocale } from "@/i18n/config";
import { pairCopy } from "@/i18n/pair";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: LayoutProps<"/[locale]/pair">): Promise<Metadata> {
  const { locale } = await params;
  const l = isLocale(locale) ? locale : "zh-Hans";
  return pageMetadata(l, "/pair", pairCopy[l].title, pairCopy[l].lead);
}

/** 下面几页的编号在请求时才知道，页面里的 useParams 需要 Suspense 兜底 */
export default function PairLayout({ children }: LayoutProps<"/[locale]/pair">) {
  return <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>;
}
