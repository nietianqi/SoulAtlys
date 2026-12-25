import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { isLocale } from "@/i18n/config";
import { quizSearch } from "@/i18n/quizSearch";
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
  const { questionCount, minutes } = quiz.data;
  // 每套测评都有自己的标题和说明（quizSearch.test.ts 会核对），万一没有就用产品里的名字和介绍
  const [title, description] = quizSearch[locale][slug] ?? [quiz.data.title, quiz.data.intro];
  const fill = (text: string) => text.replace("{n}", String(questionCount)).replace("{m}", String(minutes));
  return pageMetadata(locale, `/quiz/${slug}`, fill(title), fill(description), await quizLocales(slug));
}

export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const quiz = await quizDetail(slug, locale);
  if (quiz.state === "NONE") notFound();
  // 后端没有回应时照样打开，由浏览器再取一次，取不到就显示重试按钮
  if (quiz.state === "DOWN") return <QuizIntro slug={slug} initial={null} />;
  const faq = quizSearch[locale][slug];
  return (
    <PublicPage params={params} path={`/quiz/${slug}`} quiz={{ name: quiz.data.title, locales: await quizLocales(slug) }}>
      <QuizIntro slug={slug} initial={quiz.data} faq={faq && [faq[2], faq[3]]} />
    </PublicPage>
  );
}
