import Link from "next/link";
import { notFound } from "next/navigation";
import { Picker } from "@/components/feelings/Picker";
import { Icon } from "@/components/icons";
import { Sources } from "@/components/practice/Sources";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { feelingsPage, feelingWords } from "@/content/feelings";
import { practice } from "@/content/practice";
import { toolGuides } from "@/content/tools";
import { isLocale } from "@/i18n/config";
import { japanArticles } from "@/i18n/japanArticles";
import { FAMILIES, FEELINGS_NEXT, FEELINGS_SOURCES, NEXT } from "@/lib/feelings";
import { metadataFor, pageCopy } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/feelings");

const h2 = "serif px-1 text-[19px] font-semibold leading-snug [&:lang(ko)]:break-keep";
const rows = "glass flex flex-col divide-y divide-[var(--glass-border)] rounded-[22px] px-5";

export default function Page({ params }: PageProps<"/[locale]/feelings">) {
  return (
    <PublicPage params={params} path="/feelings">
      <Feelings params={params} />
    </PublicPage>
  );
}

/** 情绪词表：先选类，再挑词，能复制也能存进心事。下面讲怎么找词、容易弄混的感受和别的语言里的词 */
async function Feelings({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { name, title, lead, tool, families, how, differ, elsewhere, parts, care, faq } = feelingsPage[locale];
  const c = toolGuides[locale];
  const { labels } = practice[locale];
  const links = Object.fromEntries(FAMILIES.flatMap((f) => (NEXT[f] ? [[f, { href: `/${locale}${NEXT[f]}`, name: pageCopy(locale, NEXT[f]).name }]] : [])));
  return (
    <main className="min-h-dvh pb-6">
      <TopBar title={name} heading={false} backHref={`/${locale}/library`} />
      <div className="flex flex-col gap-7 px-4">
        <header className="flex flex-col gap-2 px-1">
          <h1 className="serif text-[24px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{title}</h1>
          <p className="text-[16px] leading-7">{lead}</p>
        </header>
        <Picker c={labels} name={name} words={feelingWords[locale]} tool={tool} families={families} links={links} />
        <section className="flex flex-col gap-2.5">
          <h2 className={h2}>{how.heading}</h2>
          <ol className="glass flex list-decimal flex-col gap-2.5 rounded-[22px] py-4 pl-10 pr-5 text-[15px] leading-7 marker:text-accent">
            {how.list.map((item) => <li key={item} className="pl-1">{item}</li>)}
          </ol>
        </section>
        <section className="flex flex-col gap-2.5">
          <h2 className={h2}>{differ.heading}</h2>
          <div className={rows}>
            {differ.pairs.map(([names, text]) => (
              <div key={names} className="py-3.5">
                <h3 className="text-[15px] font-semibold leading-6 [&:lang(ko)]:break-keep">{names}</h3>
                <p className="mt-1 text-[15px] leading-7 text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="flex flex-col gap-2.5">
          <h2 className={h2}>{elsewhere.heading}</h2>
          <p className="px-1 text-[16px] leading-8">{elsewhere.lead}</p>
          <dl className={rows}>
            {elsewhere.words.map(([word, reading, meaning]) => (
              <div key={word} className="py-3.5">
                <dt className="flex flex-wrap items-baseline gap-x-2 text-[16px] font-semibold leading-6">{word}<small className="text-[13px] font-normal text-soft">{reading}</small></dt>
                <dd className="mt-1 text-[15px] leading-7 text-muted">{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
        {parts.map(([heading, body]) => (
          <section key={heading} className="flex flex-col gap-2">
            <h2 className={h2}>{heading}</h2>
            <p className="px-1 text-[16px] leading-8">{body}</p>
          </section>
        ))}
        <section className="glass flex flex-col gap-2 rounded-[22px] px-5 py-4">
          <h2 className="text-[16px] font-semibold [&:lang(ko)]:break-keep">{labels.care}</h2>
          <p className="text-[15px] leading-7">{care}</p>
          <Link href={`/${locale}/help`} className="btn-ghost glass mt-1 !text-[15px]"><Icon name="lifebuoy" size={18} />{japanArticles[locale].careGo}</Link>
        </section>
        <section aria-labelledby="feelings-faq" className="flex flex-col gap-2.5">
          <h2 id="feelings-faq" className={h2}>{c.faq}</h2>
          <div className={rows}>
            {faq.map(([question, answer]) => (
              <div key={question} className="py-3.5">
                <h3 className="text-[15px] font-semibold leading-6 [&:lang(ko)]:break-keep">{question}</h3>
                <p className="mt-1 text-[15px] leading-7 text-muted">{answer}</p>
              </div>
            ))}
          </div>
        </section>
        <nav aria-labelledby="feelings-next" className="flex flex-col gap-2.5">
          <h2 id="feelings-next" className={h2}>{c.more}</h2>
          <SkyLinks items={FEELINGS_NEXT.map((to) => ({ href: `/${locale}${to}`, icon: "heart" as const, name: pageCopy(locale, to).name }))} />
        </nav>
        <Sources heading={labels.sources} keys={FEELINGS_SOURCES} />
      </div>
    </main>
  );
}
