import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { LoveActions } from "@/components/love/LoveActions";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { love, loveGuides } from "@/content/love";
import { isLocale, type Locale } from "@/i18n/config";
import { loveCopy } from "@/i18n/love";
import { isLoveTopic, isSafetyTopic, LOVE_LINKS, LOVE_READS, LOVE_TOPICS, needsHelp, type LoveTopic } from "@/lib/love";
import { metadataFor, pageCopy } from "@/lib/pageCopy";
import { features } from "@/lib/stage";

/** 正文直接写进网页，不先放在隐藏块里等脚本揭开；清单以外的地址等结果出来再回，状态码才对 */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return LOVE_TOPICS.map((topic) => ({ topic }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/love/[topic]">): Promise<Metadata> {
  const { locale, topic } = await params;
  if (!isLocale(locale) || !isLoveTopic(topic)) return {};
  return metadataFor(`/love/${topic}`)({ params });
}

/** 一类恋爱情境：点开一个问题，先分清看到的和猜的，再给一句可以说的话 */
export default async function LoveTopicPage({ params }: PageProps<"/[locale]/love/[topic]">) {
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
  const { name, lead, items } = love[locale][topic];
  const { cases, topics } = loveGuides[locale];
  const guide = topics[topic];
  const safety = isSafetyTopic(topic);
  return (
    <>
      <TopBar title={name} backHref={`/${locale}/love`} />
      <div className="flex flex-col gap-5 px-4">
        <header className="flex flex-col gap-1.5 px-1">
          <h2 className="serif text-[22px] font-bold leading-snug [&:lang(ko)]:break-keep">{guide.title}</h2>
          <p className="text-sm leading-6 text-muted">{lead}</p>
        </header>
        {safety && (
          <Link href={`/${locale}/help`} className="glass flex items-center gap-3 rounded-[22px] px-4 py-3">
            <Icon name="lifebuoy" size={22} className="shrink-0 text-danger" />
            <span className="flex-1 text-sm leading-6">{c.safety}</span>
            <Icon name="chevronRight" size={18} className="shrink-0" />
          </Link>
        )}
        <figure className="glass-strong rounded-[24px] px-5 py-4">
          <figcaption className="text-[13px] text-muted">{guide.say[0]}</figcaption>
          <p className="serif mt-1.5 text-[18px] font-semibold leading-8 [&:lang(ko)]:break-keep">{guide.say[1]}</p>
        </figure>
        {guide.sections.map(([heading, body]) => (
          <section key={heading} className="px-1">
            <h2 className="serif text-[18px] font-semibold leading-snug [&:lang(ko)]:break-keep">{heading}</h2>
            {typeof body === "string" ? <p className="mt-1.5 text-[15px] leading-7">{body}</p> : (
              <ol className="glass mt-2.5 flex list-decimal flex-col gap-2.5 rounded-[22px] py-4 pl-10 pr-5 text-[15px] leading-7 marker:text-accent">
                {body.map((item) => <li key={item} className="pl-1">{item}</li>)}
              </ol>
            )}
          </section>
        ))}
        {["silence", "breakup", "marriage"].includes(topic) && (
          <Link href={`/${locale}/help`} className="btn-ghost glass !text-[15px]"><Icon name="lifebuoy" size={18} />{c.helpGo}</Link>
        )}
        <h2 className="serif -mb-2 px-1 pt-2 text-[18px] font-semibold">{cases}</h2>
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
                  ) : !isSafetyTopic(topic) && <LoveActions question={question} {...LOVE_LINKS[topic]} />}
                </div>
              </details>
            </li>
          ))}
        </ul>
        {/* 讲安全的这一页，底部只放求助，不放付费咨询、社区和塔罗 */}
        {safety && <Link href={`/${locale}/help`} className="btn-ghost glass"><Icon name="lifebuoy" size={18} />{c.helpGo}</Link>}
        {!safety && (features.services || features.community) && (
          <div className="flex flex-wrap gap-2.5">
            {features.services && <Link href={`/${locale}/talk`} className="btn-ghost glass grow"><Icon name="chat" size={18} />{c.talk}</Link>}
            {features.community && <Link href={`/${locale}/community`} className="btn-ghost glass grow"><Icon name="people" size={18} />{c.community}</Link>}
          </div>
        )}
        {!safety && <SkyLinks items={[
          ...LOVE_READS[topic].map((to) => ({ href: `/${locale}${to}`, icon: to === "/comfort" || to === "/someone-to-talk-to" ? "chat" as const : "heart" as const, name: pageCopy(locale, to).title })),
          { href: `/${locale}/tarot/questions`, icon: "cards", name: pageCopy(locale, "/tarot/questions").title },
        ]} />}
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
