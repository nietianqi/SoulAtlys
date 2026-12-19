import { Suspense } from "react";

// 首批三套测评（BRD B03）。新增测评时在这里和 server 的 content/quizzes.json 同步加上。
const quizSlugs = ["intimacy", "boundaries", "japan-rhythm"];

export function generateStaticParams() {
  return quizSlugs.map((slug) => ({ slug }));
}

// 开启 Cache Components 后，列表之外的 slug 在请求时才知道，页面里的 useParams 需要 Suspense 兜底
export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>;
}
