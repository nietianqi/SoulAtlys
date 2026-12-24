import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/shell/TopBar";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { quizFlow } from "@/i18n/quizFlow";
import { quizPages } from "@/i18n/quizPages";
import { quizOutcomes } from "@/lib/quizPublic";
import { cardMetadata } from "@/lib/site";
import type { QuizOutcome, QuizOutcomes } from "@/lib/types";

type Props = Pick<PageProps<"/[locale]/quiz/[slug]/results/[key]">, "params">;

/** 维度测评写成“维度：档位”，情境测评就是做法的名字 */
const nameOf = (o: QuizOutcome, locale: Locale) => (o.trait ? `${o.trait}${locale === "en" || locale === "ko" ? ": " : "："}${o.label}` : o.label);

/** 分享出去的链接指向这里，所以要有分享卡片的标题和说明。正文只有两三段，不让搜索引擎收录 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, key } = await params;
  if (!isLocale(locale)) return {};
  const quiz = await quizOutcomes(slug, locale);
  const outcome = quiz.state === "OK" ? quiz.data.outcomes.find((o) => o.key === key) : undefined;
  if (quiz.state !== "OK" || !outcome) return {};
  const title = quizPages[locale].outcomeTitle.replace("{name}", nameOf(outcome, locale)).replace("{quiz}", quiz.data.title);
  return cardMetadata(locale, `/quiz/${slug}/results/${key}`, title, outcome.observation);
}

/** 一种结果的一般说明。谁打开都一样，不含任何人的分数和答案 */
export default async function OutcomePage({ params }: Props) {
  const { locale, slug, key } = await params;
  if (!isLocale(locale)) notFound();
  const quiz = await quizOutcomes(slug, locale);
  if (quiz.state === "NONE") notFound();
  if (quiz.state === "DOWN") return (
    <main className="min-h-dvh">
      <TopBar title={getMessages(locale).quiz.resultTitle} backHref={`/${locale}/explore#assess`} />
      <p className="mx-5 mt-16 text-center text-muted">{quizPages[locale].failed}</p>
    </main>
  );
  const outcome = quiz.data.outcomes.find((o) => o.key === key);
  if (!outcome) notFound();
  return <Outcome locale={locale} quiz={quiz.data} outcome={outcome} />;
}

function Outcome({ locale, quiz, outcome: o }: { locale: Locale; quiz: QuizOutcomes; outcome: QuizOutcome }) {
  const t = getMessages(locale);
  const c = quizPages[locale];
  const fill = (text: string) => text.replace("{quiz}", quiz.title).replace("{n}", String(quiz.questionCount)).replace("{m}", String(quiz.minutes));
  // 维度测评只列同一个维度的另外两档，其他维度是另一回事
  const others = quiz.outcomes.filter((x) => x.key !== o.key && x.trait === o.trait);
  return (
    <main className="min-h-dvh pb-[max(24px,env(safe-area-inset-bottom))]">
      <TopBar title={quiz.title} heading={false} backHref={`/${locale}/quiz/${quiz.slug}`} />
      <div className="flex flex-col gap-4 px-5">
        <header className="flex flex-col items-center gap-2 pt-2 text-center">
          <p className="text-[13px] text-muted">{fill(c.from)}</p>
          <h1 className="serif text-[26px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{nameOf(o, locale)}</h1>
          {o.about && <p className="text-[14px] leading-6 text-muted">{o.about}</p>}
        </header>
        <section className="glass-strong rounded-[24px] px-5 py-4">
          <h2 className="text-[13px] text-muted">{c.meaning}</h2>
          <p className="serif mt-1 text-[18px] font-semibold leading-8">{o.observation}</p>
          <h2 className="mt-3 text-[13px] text-muted">{t.quiz.condition}</h2>
          <p className="mt-1 text-[15px] leading-7">{o.condition}</p>
          <h2 className="mt-3 text-[13px] text-muted">{t.quiz.tip}</h2>
          <p className="mt-1 text-[15px] leading-7">{o.tip}</p>
        </section>
        <p className="rounded-[18px] bg-[var(--chip-on)] px-4 py-3 text-[14px] leading-6">{c.notType}</p>
        <section className="flex flex-col items-center gap-2 py-1 text-center">
          <h2 className="serif text-[18px] font-bold">{c.self}</h2>
          <Link href={`/${locale}/quiz/${quiz.slug}`} className="btn-primary w-full">{fill(c.start)}</Link>
        </section>
        {others.length > 0 && (
          <nav aria-labelledby="others" className="flex flex-col gap-2">
            <h2 id="others" className="px-1 text-[15px] font-semibold">{c.others}</h2>
            {others.map((x) => (
              <Link key={x.key} href={`/${locale}/quiz/${quiz.slug}/results/${x.key}`} className="glass flex min-h-12 items-center rounded-[18px] px-4 py-2 text-[15px]">{nameOf(x, locale)}</Link>
            ))}
          </nav>
        )}
        <p className="text-[13px] leading-6 text-soft">{t.quiz.notDiagnosis}</p>
        {quiz.source && <p className="text-[13px] leading-6 text-soft"><strong className="font-semibold">{quizFlow[locale].source}</strong> · {quiz.source}</p>}
      </div>
    </main>
  );
}
