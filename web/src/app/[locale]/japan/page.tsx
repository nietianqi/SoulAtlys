import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { JapanQuizzes } from "@/components/JapanQuizzes";
import { PairEntry } from "@/components/pair/PairEntry";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { japan } from "@/content/japan";
import { articles } from "@/content/japan/articles";
import { isLocale } from "@/i18n/config";
import { japanCopy } from "@/i18n/japan";
import { japanArticles } from "@/i18n/japanArticles";
import { articlePath, ARTICLES, GROUPS } from "@/lib/japan";
import { metadataFor } from "@/lib/pageCopy";
import { features } from "@/lib/stage";

export const generateMetadata = metadataFor("/japan");

export default function JapanPage({ params }: PageProps<"/[locale]/japan">) {
  return (
    <PublicPage params={params} path="/japan">
      <Japan params={params} />
    </PublicPage>
  );
}

/** 在日生活与跨文化专题：测评、双人测评、二十篇文章和十二个常见情境，每个情境给一句能直接用的日语 */
async function Japan({ params }: Pick<PageProps<"/[locale]/japan">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const c = japanCopy[locale];
  const a = japanArticles[locale];
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={`/${locale}/explore#assess`} />
      <div className="flex flex-col gap-6 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.lead}</p>
        <JapanQuizzes title={c.quizzes} />
        <PairEntry title={c.pair} />
        <nav aria-labelledby="japan-articles" className="flex flex-col gap-3">
          <h2 id="japan-articles" className="serif px-1 text-lg font-semibold">{a.list}</h2>
          {GROUPS.map((group) => (
            <div key={group} className="flex flex-col gap-2">
              <h3 className="px-1 text-[13px] text-muted">{a.groups[group]}</h3>
              <ul className="flex flex-wrap gap-2">
                {ARTICLES.filter((x) => x.group === group).map(({ slug }) => (
                  <li key={slug}><Link href={`/${locale}${articlePath(slug)}`} className="glass flex min-h-11 items-center rounded-full px-4 text-[14px]">{articles[locale][slug].name}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <section aria-labelledby="japan-scenes" className="flex flex-col gap-2.5">
          <h2 id="japan-scenes" className="serif px-1 text-lg font-semibold">{c.scenes}</h2>
          <ul className="flex flex-col gap-2.5">
            {japan[locale].map((s) => (
              <li key={s.title}>
                <details className="glass group rounded-[22px]">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <h3 className="flex-1 text-[16px] font-semibold leading-6 [&:lang(ko)]:break-keep">{s.title}</h3>
                    <Icon name="chevronRight" size={18} className="shrink-0 text-soft transition-transform group-open:rotate-90" />
                  </summary>
                  <div className="flex flex-col gap-3 px-4 pb-4 text-[15px] leading-7">
                    <p><span className="block text-[13px] text-muted">{c.look}</span>{s.look}</p>
                    <p><span className="block text-[13px] text-muted">{c.act}</span>{s.act}</p>
                    <p className="rounded-2xl bg-[var(--chip-on)] px-4 py-3"><span className="block text-[13px] text-muted">{c.say}</span>
                      <b lang="ja" className="text-[17px]">{s.say}</b>{s.means && <span className="block text-[14px] text-muted">{s.means}</span>}
                    </p>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
        {(features.services || features.community) && (
          <div className="flex flex-wrap gap-2.5">
            {features.services && <Link href={`/${locale}/talk`} className="btn-ghost glass grow"><Icon name="chat" size={18} />{c.talk}</Link>}
            {features.community && <Link href={`/${locale}/community`} className="btn-ghost glass grow"><Icon name="people" size={18} />{c.community}</Link>}
          </div>
        )}
        <p className="px-1 text-xs leading-5 text-soft">{c.note}</p>
      </div>
    </main>
  );
}
