import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { Sources } from "@/components/practice/Sources";
import { answers } from "@/content/answers";
import { practice } from "@/content/practice";
import { toolGuides } from "@/content/tools";
import { isLocale, type Locale } from "@/i18n/config";
import { discovery } from "@/i18n/discovery";
import { japanArticles } from "@/i18n/japanArticles";
import { getMessages } from "@/i18n/messages";
import { ANSWERS, type AnswerPath, type AnswerSection } from "@/lib/answers";
import { pageCopy } from "@/lib/pageCopy";
import { PUBLIC_PAGES } from "@/lib/pages";
import { features } from "@/lib/stage";
import { PickList } from "./PickList";

type Group = { scene?: Parameters<typeof PickList>[0]["scene"]; to?: string };

const ICONS: Record<string, IconName> = { "/tarot/daily": "sparkle", "/tarot/guide": "book", "/love": "heart", "/japan/lonely": "globe", "/comfort": "chat", "/someone-to-talk-to": "chat", "/overthinking": "moon", "/feelings": "book" };
const isOpen = (path: string) => PUBLIC_PAGES.some((p) => p.path === path && p.open !== false);
const h2 = "serif text-[19px] font-semibold leading-snug [&:lang(ko)]:break-keep";

/** 整页回答一个常被搜索的问题：先直接回答，给一句马上能用的话，再分节讲清楚，最后回答常见问题 */
export async function AnswerPage({ params, path }: { params: Promise<{ locale: string }>; path: AnswerPath }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { name, title, lead, say, sections, faq } = answers[locale][path];
  const { back, next, ...setup } = ANSWERS[path];
  const help = "help" in setup ? setup.help : -1;
  const c = toolGuides[locale];
  const t = getMessages(locale);
  return (
    <PublicPage params={params} path={path}>
      <main className="min-h-dvh pb-6">
        <TopBar title={name} heading={false} backHref={`/${locale}${back}`} />
        <div className="flex flex-col gap-7 px-4">
          <header className="flex flex-col gap-3 px-1">
            <h1 className="serif text-[24px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{title}</h1>
            <p className="text-[16px] leading-8">{lead}</p>
          </header>
          <figure className="glass-strong rounded-[24px] px-5 py-4">
            <figcaption className="text-[13px] text-muted">{say[0]}</figcaption>
            <p className="serif mt-1.5 text-[18px] font-semibold leading-8 [&:lang(ko)]:break-keep">{say[1]}</p>
          </figure>
          {sections.map((section, i) => (
            <section key={section.heading} className="flex flex-col gap-2.5">
              <h2 className={`${h2} px-1`}>{section.heading}</h2>
              <Body section={section} groups={setup.groups} locale={locale} />
              {i === help && (
                <Link href={`/${locale}/help`} className="btn-ghost glass mt-1 !text-[15px]"><Icon name="lifebuoy" size={18} />{japanArticles[locale].careGo}</Link>
              )}
            </section>
          ))}
          <section aria-labelledby="answer-faq" className="flex flex-col gap-2.5">
            <h2 id="answer-faq" className={`${h2} px-1`}>{c.faq}</h2>
            <div className="glass flex flex-col divide-y divide-[var(--glass-border)] rounded-[22px] px-5">
              {faq.map(([question, answer]) => (
                <div key={question} className="py-3.5">
                  <h3 className="text-[15px] font-semibold leading-6 [&:lang(ko)]:break-keep">{question}</h3>
                  <p className="mt-1 text-[15px] leading-7 text-muted">{answer}</p>
                </div>
              ))}
            </div>
          </section>
          <nav aria-labelledby="answer-next" className="flex flex-col gap-2.5">
            <h2 id="answer-next" className={`${h2} px-1`}>{c.more}</h2>
            <SkyLinks items={[
              ...("quiz" in setup ? [{ href: `/${locale}/explore#assess`, icon: "user" as const, name: t.explore.assess, note: t.explore.assessNote }] : []),
              ...next.filter(isOpen).map((to) => ({ href: `/${locale}${to}`, icon: ICONS[to] ?? "heart" as const, name: pageCopy(locale, to).title })),
            ]} />
          </nav>
          {"people" in setup && (features.community || features.services) && (
            <div className="flex flex-wrap gap-2.5">
              {features.community && <Link href={`/${locale}/community`} className="btn-ghost glass grow"><Icon name="people" size={18} />{t.tabs.community}</Link>}
              {features.services && <Link href={`/${locale}/talk`} className="btn-ghost glass grow"><Icon name="chat" size={18} />{t.tabs.talk}</Link>}
            </div>
          )}
          {"sources" in setup && <Sources heading={practice[locale].labels.sources} keys={setup.sources} />}
          {path === "/tarot/questions" && <p className="text-center text-xs leading-5 text-soft">{t.common.entertainment}</p>}
        </div>
      </main>
    </PublicPage>
  );
}

function Body({ section: { body, list, swap, groups: lists }, groups, locale }: { section: AnswerSection; groups: readonly Group[]; locale: Locale }) {
  const text = body && <p className="px-1 text-[16px] leading-8">{body}</p>;
  return (
    <>
      {!list && text}
      {list && (
        <ol className="glass flex list-decimal flex-col gap-2.5 rounded-[22px] py-4 pl-10 pr-5 text-[15px] leading-7 marker:text-accent">
          {list.map((item) => <li key={item} className="pl-1">{item}</li>)}
        </ol>
      )}
      {list && text}
      {swap && (
        <ul className="glass flex flex-col divide-y divide-[var(--glass-border)] rounded-[22px] px-5">
          {swap.pairs.map(([from, to]) => (
            <li key={from} className="flex flex-col gap-1 py-3.5 text-[15px] leading-7">
              <span className="text-muted"><small className="mr-2 text-[12px] text-soft">{swap.from}</small>{from}</span>
              <span className="font-medium"><small className="mr-2 text-[12px] font-normal text-accent">{swap.to}</small>{to}</span>
            </li>
          ))}
        </ul>
      )}
      {lists && (
        <>
          <ul className="flex flex-wrap gap-2 pb-1">
            {lists.map(([name], i) => (
              <li key={name}><a href={`#g${i + 1}`} className="glass flex min-h-11 items-center rounded-full px-4 text-[14px] [&:lang(ko)]:break-keep">{name}</a></li>
            ))}
          </ul>
          {lists.map(([name, items], i) => {
            const { scene, to } = groups[i];
            return (
              <section key={name} id={`g${i + 1}`} className="glass scroll-mt-20 rounded-[22px] px-5 pb-2 pt-4">
                <h3 className="text-[16px] font-semibold">{name}</h3>
                <PickList items={items} scene={scene} copied={discovery[locale].copied} />
                {to && isOpen(to) && (
                  <Link href={`/${locale}${to}`} className="flex min-h-12 items-center gap-2 border-t border-[var(--glass-border)] text-[14px] text-tab">
                    <Icon name={to.startsWith("/love") ? "heart" : "cards"} size={16} className="shrink-0" />
                    <span className="flex-1">{pageCopy(locale, to).name}</span>
                    <Icon name="chevronRight" size={16} className="shrink-0" />
                  </Link>
                )}
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
