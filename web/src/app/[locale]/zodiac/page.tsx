import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { SignGrid } from "@/components/zodiac/SignGrid";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { zodiacCopy } from "@/i18n/zodiac";
import { metadataFor, pageCopy } from "@/lib/pageCopy";
import { FindSign } from "./FindSign";

export const generateMetadata = metadataFor("/zodiac");

export default function ZodiacPage({ params }: PageProps<"/[locale]/zodiac">) {
  return (
    <PublicPage params={params} path="/zodiac">
      <Zodiac params={params} />
    </PublicPage>
  );
}

/** 十二星座（PRD F04）：选星座，或填生日的月和日按固定日期表对应。不限次，不保存 */
async function Zodiac({ params }: Pick<PageProps<"/[locale]/zodiac">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  const c = zodiacCopy[locale];
  return (
    <main className="relative min-h-dvh overflow-x-clip pb-4">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_60%_at_50%_20%,rgba(120,136,230,0.26),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_20%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={t.zodiac.title} backHref={`/${locale}/explore#tarot`} />
      <div className="relative flex flex-col gap-5 px-4">
        <section aria-labelledby="pick" className="flex flex-col gap-3">
          <div className="px-1">
            <h2 id="pick" className="serif text-[22px] font-bold">{t.zodiac.pick}</h2>
            <p className="mt-1 text-sm leading-6 text-muted">{c.weekly}</p>
          </div>
          <SignGrid locale={locale} />
        </section>
        <FindSign />
        <SkyLinks items={[
          { href: `/${locale}/chart`, icon: "orbit", name: pageCopy(locale, "/chart").title },
          { href: `/${locale}/sky`, icon: "moon", name: c.sky },
        ]} />
        <p className="px-1 text-center text-[12px] text-soft">{t.common.entertainment}</p>
      </div>
    </main>
  );
}
