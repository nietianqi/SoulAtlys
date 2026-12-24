import { Suspense } from "react";
import { QUIZ_SLUGS } from "@/lib/quizSlugs";

export function generateStaticParams() {
  return QUIZ_SLUGS.map((slug) => ({ slug }));
}

// 开启 Cache Components 后，列表之外的 slug 在请求时才知道，页面里的 useParams 需要 Suspense 兜底
export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>;
}
