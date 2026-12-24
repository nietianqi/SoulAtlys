import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { isLocale } from "@/i18n/config";
import { quizPages } from "@/i18n/quizPages";
import { quizDetail, quizLocales } from "@/lib/quizPublic";
import { pageMetadata } from "@/lib/site";
import { QuizIntro } from "./QuizIntro";

type Props = Pick<PageProps<"/[locale]/quiz/[slug]">, "params">;

/** 只有这种语言经过真人复核的测评才允许收录，和站点地图用同一份名单 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const quiz = await quizDetail(slug, locale);
  if (quiz.state !== "OK") return {};
  const { title, intro, questionCount, minutes } = quiz.data;
  const c = quizPages[locale];
  const fill = (text: string) => text.replace("{title}", title).replace("{n}", String(questionCount)).replace("{m}", String(minutes));
  const gap = locale === "en" || locale === "ko" ? " " : "";
  return pageMetadata(locale, `/quiz/${slug}`, fill(c.title), intro + gap + fill(c.minutes), await quizLocales(slug));
}

export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const quiz = await quizDetail(slug, locale);
  if (quiz.state === "NONE") notFound();
  // 后端没有回应时照样打开，由浏览器再取一次，取不到就显示重试按钮
  if (quiz.state === "DOWN") return <QuizIntro slug={slug} initial={null} />;
  return (
    <PublicPage params={params} path={`/quiz/${slug}`} quiz={{ name: quiz.data.title, locales: await quizLocales(slug) }}>
      <QuizIntro slug={slug} initial={quiz.data} />
    </PublicPage>
  );
}
