import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { LoveActions } from "@/components/love/LoveActions";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { love } from "@/content/love";
import { isLocale, type Locale } from "@/i18n/config";
import { loveCopy } from "@/i18n/love";
import { isLoveTopic, LOVE_LINKS, LOVE_TOPICS, needsHelp, type LoveTopic } from "@/lib/love";
import { metadataFor } from "@/lib/pageCopy";
import { features } from "@/lib/stage";

export function generateStaticParams() {
  return LOVE_TOPICS.map((topic) => ({ topic }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/love/[topic]">): Promise<Metadata> {
  const { locale, topic } = await params;
  if (!isLocale(locale) || !isLoveTopic(topic)) return {};
  return metadataFor(`/love/${topic}`)({ params });
}

/** 一类恋爱情境：点开一个问题，先分清看到的和猜的，再给一句可以说的话 */
export default function LoveTopicPage({ params }: PageProps<"/[locale]/love/[topic]">) {
  return (
    <Suspense fallback={null}>
      <Topic params={params} />
    </Suspense>
  );
}

async function Topic({ params }: Pick<PageProps<"/[locale]/love/[topic]">, "params">) {
  const { locale, topic } = await params;
  if (!isLocale(locale) || !isLoveTopic(topic)) notFound();
  return (
    <PublicPage params={params} path={`/love/${topic}`}>
      <main className="min-h-dvh pb-10">
        <Situations locale={locale} topic={topic} />
      </main>
    </PublicPage>
  );
}

function Situations({ locale, topic }: { locale: Locale; topic: LoveTopic }) {
  const c = loveCopy[locale];
  const { name, title, lead, items } = love[locale][topic];
  return (
    <>
      <TopBar title={name} backHref={`/${locale}/love`} />
      <div className="flex flex-col gap-5 px-4">
        <header className="flex flex-col gap-1.5 px-1">
          <h2 className="serif text-[22px] font-bold leading-snug [&:lang(ko)]:break-keep">{title}</h2>
          <p className="text-sm leading-6 text-muted">{lead}</p>
        </header>
        {topic === "boundaries" && (
          <Link href={`/${locale}/help`} className="glass flex items-center gap-3 rounded-[22px] px-4 py-3">
            <Icon name="lifebuoy" size={22} className="shrink-0 text-danger" />
            <span className="flex-1 text-sm leading-6">{c.safety}</span>
            <Icon name="chevronRight" size={18} className="shrink-0" />
          </Link>
        )}
        <ul className="flex flex-col gap-2.5">
          {items.map(([question, look, act], i) => (
            <li key={question}>
              <details className="glass group rounded-[22px]">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <h3 className="flex-1 text-[16px] font-semibold leading-6 [&:lang(ko)]:break-keep">{question}</h3>
                  <Icon name="chevronRight" size={18} className="shrink-0 text-soft transition-transform group-open:rotate-90" />
                </summary>
                <div className="flex flex-col gap-3 px-4 pb-4">
                  <p className="text-[15px] leading-7"><span className="block text-[13px] text-muted">{c.look}</span>{look}</p>
                  <p className="rounded-2xl bg-[var(--chip-on)] px-4 py-3 text-[15px] leading-7"><span className="block text-[13px] text-muted">{c.act}</span>{act}</p>
                  {needsHelp(topic, i) ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-[13px] leading-6 text-muted">{c.help}</p>
                      <Link href={`/${locale}/help`} className="btn-ghost glass !text-[15px]"><Icon name="lifebuoy" size={18} />{c.helpGo}</Link>
                    </div>
                  ) : <LoveActions question={question} {...LOVE_LINKS[topic]} />}
                </div>
              </details>
            </li>
          ))}
        </ul>
        {(features.services || features.community) && (
          <div className="flex flex-wrap gap-2.5">
            {features.services && <Link href={`/${locale}/talk`} className="btn-ghost glass grow"><Icon name="chat" size={18} />{c.talk}</Link>}
            {features.community && <Link href={`/${locale}/community`} className="btn-ghost glass grow"><Icon name="people" size={18} />{c.community}</Link>}
          </div>
        )}
        <nav aria-labelledby="love-others" className="flex flex-col gap-2.5">
          <h2 id="love-others" className="serif px-1 text-lg font-semibold">{c.others}</h2>
          <div className="flex flex-wrap gap-2">
            {LOVE_TOPICS.filter((key) => key !== topic).map((key) => (
              <Link key={key} href={`/${locale}/love/${key}`} className="glass flex min-h-11 items-center rounded-full px-4 text-[14px]">{love[locale][key].name}</Link>
            ))}
          </div>
        </nav>
        <p className="text-center text-xs leading-5 text-muted">{c.note}</p>
      </div>
    </>
  );
}
