import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Directory } from "@/components/practice/Directory";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { practice } from "@/content/practice";
import { isLocale } from "@/i18n/config";
import { japanArticles } from "@/i18n/japanArticles";
import { metadataFor } from "@/lib/pageCopy";
import { practiceSummary } from "@/lib/practice";

export const generateMetadata = metadataFor("/practice");

/** 自助练习的目录：按现在的情况找，不按方法的名字找 */
export default async function PracticeHub({ params }: PageProps<"/[locale]/practice">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { hub, catalog } = practice[locale];
  return (
    <PublicPage params={params} path="/practice">
      <main className="min-h-dvh pb-6">
        <TopBar title={hub.name} heading={false} backHref={`/${locale}/library`} />
        <div className="flex flex-col gap-6 px-4">
          <header className="flex flex-col gap-2 px-1">
            <h1 className="serif text-[24px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{hub.title}</h1>
            <p className="text-[16px] leading-7">{hub.lead}</p>
          </header>
          <Directory locale={locale} items={practiceSummary(practice[locale])} labels={catalog.filters} />
          <section className="flex flex-col gap-2.5">
            <p className="px-1 text-[14px] leading-6 text-muted">{hub.note}</p>
            <Link href={`/${locale}/help`} className="btn-ghost glass !text-[15px]"><Icon name="lifebuoy" size={18} />{japanArticles[locale].careGo}</Link>
          </section>
        </div>
      </main>
    </PublicPage>
  );
}
