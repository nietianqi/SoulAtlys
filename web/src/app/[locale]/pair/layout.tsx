import { Suspense } from "react";

/** 下面几页的编号在请求时才知道，页面里的 useParams 需要 Suspense 兜底 */
export default function PairLayout({ children }: LayoutProps<"/[locale]/pair">) {
  return <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>;
}
