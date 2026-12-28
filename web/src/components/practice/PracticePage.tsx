import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { practice } from "@/content/practice";
import { toolGuides } from "@/content/tools";
import { isLocale } from "@/i18n/config";
import { japanArticles } from "@/i18n/japanArticles";
import { pageCopy } from "@/lib/pageCopy";
import { PRACTICES, SOURCES, type PracticePath, type PracticeText } from "@/lib/practice";
import { Breath, Ground, Muscle, Shuffle } from "./Guided";
import { PRACTICE_ICONS } from "./icons";
import { Thought, Worries } from "./Written";

const h2 = "serif px-1 text-[19px] font-semibold leading-snug [&:lang(ko)]:break-keep";

/** 一个练习一页：第一屏就能开始，下面再讲不看屏幕怎么做、有没有依据、什么时候该停下 */
export async function PracticePage({ params, path }: { params: Promise<{ locale: string }>; path: PracticePath }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const text = practice[locale];
  const { name, title, lead, how, parts, care, faq } = text.pages[path];
  const { next, sources } = PRACTICES[path];
  const c = toolGuides[locale];
  return (
    <PublicPage params={params} path={path}>
      <main className="min-h-dvh pb-6">
        <TopBar title={name} heading={false} backHref={`/${locale}/practice`} />
        <div className="flex flex-col gap-7 px-4">
          <header className="flex flex-col gap-2 px-1">
            <h1 className="serif text-[24px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{title}</h1>
            <p className="text-[16px] leading-7">{lead}</p>
          </header>
          <Exercise path={path} name={name} text={text} />
          <section className="flex flex-col gap-2.5">
            <h2 className={h2}>{how.heading}</h2>
            <ol className="glass flex list-decimal flex-col gap-2.5 rounded-[22px] py-4 pl-10 pr-5 text-[15px] leading-7 marker:text-accent">
              {how.list.map((item) => <li key={item} className="pl-1">{item}</li>)}
            </ol>
          </section>
          {parts.map(([heading, body]) => (
            <section key={heading} className="flex flex-col gap-2">
              <h2 className={h2}>{heading}</h2>
              <p className="px-1 text-[16px] leading-8">{body}</p>
            </section>
          ))}
          <section className="glass flex flex-col gap-2 rounded-[22px] px-5 py-4">
            <h2 className="text-[16px] font-semibold [&:lang(ko)]:break-keep">{text.labels.care}</h2>
            <p className="text-[15px] leading-7">{care}</p>
            <Link href={`/${locale}/help`} className="btn-ghost glass mt-1 !text-[15px]"><Icon name="lifebuoy" size={18} />{japanArticles[locale].careGo}</Link>
          </section>
          <section aria-labelledby="practice-faq" className="flex flex-col gap-2.5">
            <h2 id="practice-faq" className={h2}>{c.faq}</h2>
            <div className="glass flex flex-col divide-y divide-[var(--glass-border)] rounded-[22px] px-5">
              {faq.map(([question, answer]) => (
                <div key={question} className="py-3.5">
                  <h3 className="text-[15px] font-semibold leading-6 [&:lang(ko)]:break-keep">{question}</h3>
                  <p className="mt-1 text-[15px] leading-7 text-muted">{answer}</p>
                </div>
              ))}
            </div>
          </section>
          <nav aria-labelledby="practice-next" className="flex flex-col gap-2.5">
            <h2 id="practice-next" className={h2}>{c.more}</h2>
            <SkyLinks items={next.map((to) => ({ href: `/${locale}${to}`, icon: PRACTICE_ICONS[to as PracticePath] ?? "heart", name: pageCopy(locale, to).name, note: to in text.pages ? text.pages[to as PracticePath].when : undefined }))} />
          </nav>
          <section aria-labelledby="practice-sources" className="px-1 text-[13px] leading-6 text-muted">
            <h2 id="practice-sources" className="font-semibold">{text.labels.sources}</h2>
            <ul>{sources.map((key) => <li key={key}><a href={SOURCES[key][1]} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center underline">{SOURCES[key][0]}</a></li>)}</ul>
          </section>
        </div>
      </main>
    </PublicPage>
  );
}

function Exercise({ path, name, text }: { path: PracticePath; name: string; text: PracticeText }) {
  const c = text.labels;
  switch (path) {
    case "/practice/breathing": return <Breath c={c} copy={text.breath} />;
    case "/practice/grounding": return <Ground c={c} copy={text.ground} />;
    case "/practice/muscle-relaxation": return <Muscle c={c} copy={text.muscle} />;
    case "/practice/cognitive-shuffle": return <Shuffle c={c} copy={text.shuffle} />;
    case "/practice/worry-time": return <Worries minute={text.breath.minute} c={c} name={name} copy={text.worry} />;
    case "/practice/thought-record": return <Thought c={c} name={name} copy={text.thought} />;
  }
}
