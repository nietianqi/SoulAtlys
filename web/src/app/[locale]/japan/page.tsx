import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { JapanQuizzes } from "@/components/JapanQuizzes";
import { PairEntry } from "@/components/pair/PairEntry";
import { TopBar } from "@/components/shell/TopBar";
import { japan } from "@/content/japan";
import { isLocale } from "@/i18n/config";
import { japanCopy } from "@/i18n/japan";
import { pageMetadata } from "@/lib/site";
import { features } from "@/lib/stage";

export async function generateMetadata({ params }: PageProps<"/[locale]/japan">): Promise<Metadata> {
  const { locale } = await params;
  const l = isLocale(locale) ? locale : "zh-Hans";
  return pageMetadata(l, "/japan", japanCopy[l].title, japanCopy[l].lead);
}

/** 在日生活与跨文化专题：测评、双人测评和十二个常见情境，每个情境给一句能直接用的日语 */
export default async function JapanPage({ params }: PageProps<"/[locale]/japan">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const c = japanCopy[locale];
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={`/${locale}/explore#assess`} />
      <div className="flex flex-col gap-6 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.lead}</p>
        <JapanQuizzes title={c.quizzes} />
        <PairEntry title={c.pair} />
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
