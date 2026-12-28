import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { isLocale, type Locale } from "@/i18n/config";
import { library } from "@/i18n/library";
import { below, DIRECTORY, isPublished } from "@/lib/pages";
import { metadataFor, pageCopy } from "@/lib/pageCopy";
import { quizLocales, reviewedQuizzes } from "@/lib/quizPublic";

export const generateMetadata = metadataFor("/library");

export default function LibraryPage({ params }: PageProps<"/[locale]/library">) {
  return (
    <PublicPage params={params} path="/library">
      <Library params={params} />
    </PublicPage>
  );
}

/** 知识库：公开页面的目录。首页和探索页只放一个到这里的链接，每个公开页面都能从这里走到（lib/pages.test.ts 会查） */
async function Library({ params }: Pick<PageProps<"/[locale]/library">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const c = library[locale];
  return (
    <main className="min-h-dvh pb-6">
      <TopBar title={c.title} backHref={`/${locale}/explore`} />
      <div className="flex flex-col gap-7 px-4">
        <p className="px-1 text-[15px] leading-7 text-muted">{c.lead}</p>
        {DIRECTORY.map(({ key, paths }) => {
          const listed = paths.filter((p) => isPublished(p, locale));
          if (!listed.length && key !== "assess") return null;
          // 牌义有七十多页，从牌义那一页进；其他主题的下一级直接列出来
          const under = listed.filter((p) => p !== "/tarot/guide").flatMap((p) => below(p)).filter((p) => !paths.includes(p) && isPublished(p, locale));
          return (
            <section key={key} aria-labelledby={`lib-${key}`} className="flex flex-col gap-2.5">
              <h2 id={`lib-${key}`} className="serif px-1 text-[19px] font-semibold">{c.groups[key]}</h2>
              <ul className="flex flex-col gap-2 lg:grid lg:grid-cols-2 [&>:only-child]:col-span-full">
                {listed.map((path) => <Entry key={path} href={`/${locale}${path}`} name={pageCopy(locale, path).name} about={brief(pageCopy(locale, path).description)} />)}
                {key === "assess" && <>
                  <Suspense fallback={null}><Quizzes locale={locale} /></Suspense>
                  <Entry href={`/${locale}/explore#assess`} name={c.quizzes} />
                </>}
              </ul>
              {under.length > 0 && <ul className="flex flex-wrap gap-2">
                {under.map((path) => <li key={path}>
                  <Link href={`/${locale}${path}`} className="glass flex min-h-11 items-center rounded-full px-4 text-[14px]">{pageCopy(locale, path).name}</Link>
                </li>)}
              </ul>}
            </section>
          );
        })}
      </div>
    </main>
  );
}

/** 复核过的测评，和双人测评一样由复核记录决定列不列 */
async function Quizzes({ locale }: { locale: Locale }) {
  const [quizzes, pair] = await Promise.all([reviewedQuizzes(locale), quizLocales("pair")]);
  const two = pageCopy(locale, "/pair");
  return <>
    {quizzes.map((q) => <Entry key={q.slug} href={`/${locale}/quiz/${q.slug}`} name={q.title} />)}
    {pair.includes(locale) && <Entry href={`/${locale}/pair`} name={two.name} about={brief(two.description)} />}
  </>;
}

/** 目录里只显示两行：取到第一句说完，太短就多取一句，引号里的问号不算 */
function brief(text: string) {
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    if ("「“".includes(text[i])) quoted = true;
    else if ("」”".includes(text[i])) quoted = false;
    else if (!quoted && i >= 23 && "。？！.?!".includes(text[i])) return text.slice(0, i + 1);
  }
  return text;
}

function Entry({ href, name, about }: { href: string; name: ReactNode; about?: string }) {
  return (
    <li>
      <Link href={href} className="glass flex h-full min-h-14 items-center gap-3 rounded-[20px] px-4 py-3">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[16px] font-medium leading-6 [&:lang(ko)]:break-keep">{name}</span>
          {about && <span className="line-clamp-2 text-[13px] leading-5 text-muted">{about}</span>}
        </span>
        <Icon name="chevronRight" size={18} className="shrink-0 text-soft" />
      </Link>
    </li>
  );
}
