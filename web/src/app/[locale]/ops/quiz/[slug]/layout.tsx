import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { robots: { index: false } };

// 开启 Cache Components 后，动态段在请求时才知道，页面里的 useParams 需要 Suspense 兜底
export default function SheetLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>;
}
