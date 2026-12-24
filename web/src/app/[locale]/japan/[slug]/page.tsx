import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { JapanQuizzes } from "@/components/JapanQuizzes";
import { PairEntry } from "@/components/pair/PairEntry";
import { PublicPage } from "@/components/seo/PublicPage";
import { SmallStep } from "@/components/SmallStep";
import { TopBar } from "@/components/shell/TopBar";
import { articles } from "@/content/japan/articles";
import { isLocale, type Locale } from "@/i18n/config";
import { japanCopy } from "@/i18n/japan";
import { japanArticles, OFFICE_CHECKED, officeUrl } from "@/i18n/japanArticles";
import { articlePath, ARTICLES, findArticle, type ArticleSlug } from "@/lib/japan";
import { metadataFor } from "@/lib/pageCopy";
import { features } from "@/lib/stage";

type Props = Pick<PageProps<"/[locale]/japan/[slug]">, "params">;

export function generateStaticParams() {
  return ARTICLES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return findArticle(slug) ? metadataFor(articlePath(slug))({ params }) : {};
}

/** 在日生活的一个困扰：先直接回答，再讲三点，给两句能直接用的日语和一件今天能做的小事 */
export default function ArticlePage({ params }: PageProps<"/[locale]/japan/[slug]">) {
  return (
    <Suspense fallback={null}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: Props) {
  const { locale, slug } = await params;
  const article = findArticle(slug);
  if (!isLocale(locale) || !article) notFound();
  const c = japanCopy[locale];
  const a = japanArticles[locale];
  const text = articles[locale][article.slug];
  return (
    <PublicPage params={params} path={articlePath(slug)}>
      <main className="min-h-dvh pb-10">
        <TopBar title={c.title} heading={false} backHref={`/${locale}/japan`} />
        <div className="flex flex-col gap-6 px-4">
          <header className="flex flex-col gap-3 px-1">
            <h1 className="serif text-[24px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{text.title}</h1>
            <p className="rounded-[20px] bg-[var(--chip-on)] px-4 py-3 text-[16px] leading-8">{text.answer}</p>
          </header>
          {text.parts.map(([title, body]) => (
            <section key={title} className="flex flex-col gap-1.5 px-1">
              <h2 className="serif text-[18px] font-semibold leading-7 [&:lang(ko)]:break-keep">{title}</h2>
              <p className="text-[16px] leading-8">{body}</p>
            </section>
          ))}
          <section aria-labelledby="article-say" className="flex flex-col gap-2.5">
            <h2 id="article-say" className="serif px-1 text-lg font-semibold">{a.say}</h2>
            {article.say.map((say, i) => (
              <p key={say} className="glass rounded-[22px] px-4 py-3">
                <b lang="ja" className="block text-[17px] leading-7">{say}</b>
                <span className="block text-[14px] leading-6 text-muted">{text.notes[i]}</span>
              </p>
            ))}
          </section>
          <section aria-labelledby="article-step" className="flex flex-col gap-2.5">
            <h2 id="article-step" className="serif px-1 text-lg font-semibold">{a.step}</h2>
            <p className="px-1 text-[16px] leading-8">{text.step}</p>
            <SmallStep area="JAPAN_LIFE" tip={text.step} quick back={articlePath(slug)} />
          </section>
          {article.office && <Office locale={locale} office={article.office} />}
          {article.care && (
            <Link href={`/${locale}/help`} className="glass flex items-center gap-3 rounded-[22px] px-4 py-3">
              <Icon name="lifebuoy" size={22} className="shrink-0 text-danger" />
              <span className="flex-1 text-sm leading-6">{a.care}<b className="block text-tab">{a.careGo}</b></span>
              <Icon name="chevronRight" size={18} className="shrink-0" />
            </Link>
          )}
          {article.pair && <PairEntry title={c.pair} />}
          <JapanQuizzes title={a.quiz} only={article.quiz} />
          <nav aria-labelledby="article-next" className="flex flex-col gap-2.5">
            <h2 id="article-next" className="serif px-1 text-lg font-semibold">{a.next}</h2>
            {article.next.map((next) => (
              <Link key={next} href={`/${locale}${articlePath(next)}`} className="glass flex min-h-14 items-center gap-3 rounded-[22px] px-4 py-3 text-[15px] leading-6 [&:lang(ko)]:break-keep">
                <span className="flex-1">{articles[locale][next as ArticleSlug].title}</span>
                <Icon name="chevronRight" size={18} className="shrink-0 text-soft" />
              </Link>
            ))}
          </nav>
          {(features.services || features.community) && (
            <div className="flex flex-wrap gap-2.5">
              {features.services && <Link href={`/${locale}/talk`} className="btn-ghost glass grow"><Icon name="chat" size={18} />{c.talk}</Link>}
              {features.community && <Link href={`/${locale}/community`} className="btn-ghost glass grow"><Icon name="people" size={18} />{c.community}</Link>}
            </div>
          )}
          <p className="px-1 text-xs leading-5 text-soft">{c.note}</p>
        </div>
      </main>
    </PublicPage>
  );
}

function Office({ locale, office }: { locale: Locale; office: keyof typeof officeUrl }) {
  const a = japanArticles[locale];
  const [name, about] = a.offices[office];
  return (
    <section aria-labelledby="article-office" className="flex flex-col gap-2.5">
      <h2 id="article-office" className="serif px-1 text-lg font-semibold">{a.office}</h2>
      <a href={officeUrl[office][locale]} target="_blank" rel="noreferrer" className="glass flex items-center gap-3 rounded-[22px] px-4 py-3">
        <Icon name="globe" size={20} className="shrink-0 text-tab" />
        <span className="flex-1"><b className="block text-[15px] leading-6">{name}</b><span className="block text-[13px] leading-6 text-muted">{about}</span></span>
        <Icon name="chevronRight" size={18} className="shrink-0" />
      </a>
      <p className="px-1 text-xs leading-5 text-soft">{a.checked.replace("{date}", OFFICE_CHECKED)}</p>
    </section>
  );
}
