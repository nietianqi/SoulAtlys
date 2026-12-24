import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LanguageLinks } from "@/components/seo/LanguageLinks";
import { isLocale, type Locale } from "@/i18n/config";
import { library } from "@/i18n/library";
import { trail } from "@/lib/pages";
import { pageCopy } from "@/lib/pageCopy";
import { openLocales } from "@/lib/quizPublic";
import { siteUrl } from "@/lib/site";

type Props = {
  params: Promise<{ locale: string }>;
  path: string;
  /** 测评不在 lib/pages.ts 的清单里：能不能收录由复核记录决定，所以名称和发布的语言由页面传进来 */
  quiz?: { name: string; locales: readonly Locale[] };
  children: ReactNode;
};

/** 公开页面的外壳：页尾放面包屑和其他语言的链接，首页和探索页再放知识库的入口，另外写一份给搜索引擎看的结构化数据 */
export async function PublicPage({ params, path, quiz, children }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const languages = quiz ? quiz.locales : await openLocales(path);
  const published = languages.includes(locale);
  const steps = quiz ? [...trail("/explore").map((p) => step(locale, p)), { path, name: quiz.name }] : trail(path).map((p) => step(locale, p));
  return (
    <>
      {children}
      <footer className="flex flex-col gap-1 px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-2">
        {(path === "" || path === "/explore") && <LibraryLink locale={locale} />}
        {path !== "" && <Crumbs locale={locale} steps={steps} />}
        <LanguageLinks path={path} locales={published ? languages : []} />
      </footer>
      {published && siteUrl && <JsonLd data={path === "" ? home(locale, siteUrl) : breadcrumb(locale, steps, siteUrl)} />}
    </>
  );
}

/** 首页和探索页只放一个入口，全部公开内容在知识库里按主题列出来 */
function LibraryLink({ locale }: { locale: Locale }) {
  const c = library[locale];
  return (
    <Link href={`/${locale}/library`} className="glass flex min-h-14 items-center gap-3 rounded-[20px] px-4 py-2.5">
      <Icon name="book" size={20} className="shrink-0 text-tab" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-medium">{c.title}</span>
        <span className="text-[13px] leading-5 text-muted">{c.hint}</span>
      </span>
      <Icon name="chevronRight" size={18} className="shrink-0 text-soft" />
    </Link>
  );
}

/** 面包屑：和写给搜索引擎的那份内容一样 */
function Crumbs({ locale, steps }: { locale: Locale; steps: { path: string; name: string }[] }) {
  return (
    <nav aria-label={library[locale].here}>
      <ol className="flex flex-wrap items-center justify-center gap-x-1.5 text-[13px] text-muted">
        {[step(locale, ""), ...steps].map(({ path, name }, i) => <li key={path} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden>›</span>}
          {i === steps.length ? <span aria-current="page">{name}</span>
            : <Link href={`/${locale}${path}`} className="flex min-h-11 items-center">{name}</Link>}
        </li>)}
      </ol>
    </nav>
  );
}

const step = (locale: Locale, path: string) => ({ path, name: pageCopy(locale, path).name });

function home(locale: Locale, site: string) {
  const { description } = pageCopy(locale, "");
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${site}/#organization`, name: "SoulAtlys", url: `${site}/` },
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        name: "SoulAtlys",
        alternateName: ["心屿", "ソウルアトリス", "소울아틀리스"],
        url: `${site}/`,
        description,
        inLanguage: locale,
        publisher: { "@id": `${site}/#organization` },
      },
    ],
  };
}

function breadcrumb(locale: Locale, steps: { path: string; name: string }[], site: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ path: "", name: "SoulAtlys" }, ...steps].map(({ path, name }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${site}/${locale}${path}`,
    })),
  };
}

function JsonLd({ data }: { data: object }) {
  // 换掉 <，免得内容里出现 </script> 时提前结束
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
