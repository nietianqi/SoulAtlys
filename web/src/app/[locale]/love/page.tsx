import Link from "next/link";
import { notFound } from "next/navigation";
import { LoveCard } from "@/components/love/LoveCard";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { love } from "@/content/love";
import { isLocale } from "@/i18n/config";
import { discovery } from "@/i18n/discovery";
import { loveCopy } from "@/i18n/love";
import { PairEntry } from "@/components/pair/PairEntry";
import { LOVE_TOPICS } from "@/lib/love";
import { metadataFor, pageCopy } from "@/lib/pageCopy";
import { features } from "@/lib/stage";

export const generateMetadata = metadataFor("/love");

export default function LovePage({ params }: PageProps<"/[locale]/love">) {
  return (
    <PublicPage params={params} path="/love">
      <Love params={params} />
    </PublicPage>
  );
}

/** 恋爱专题：十类情境，下面是感情主题的每日一牌。不登录也能看 */
async function Love({ params }: Pick<PageProps<"/[locale]/love">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const c = loveCopy[locale];
  const topics = love[locale];
  return (
    <main className="relative min-h-dvh overflow-x-clip pb-10">
      <TopBar title={discovery[locale].love} backHref={`/${locale}/explore#tarot`} />
      <div className="flex flex-col gap-6 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.lead}</p>
        <section aria-labelledby="love-pick" className="flex flex-col gap-2.5">
          <h2 id="love-pick" className="serif px-1 text-lg font-semibold">{c.pick}</h2>
          <ul className="grid grid-cols-2 gap-2.5">
            {LOVE_TOPICS.map((key) => (
              <li key={key} className="flex">
                <Link href={`/${locale}/love/${key}`} className="glass flex min-h-[92px] w-full flex-col gap-1 rounded-[22px] px-4 py-3">
                  <b className="text-[16px]">{topics[key].name}</b>
                  <span className="text-[13px] leading-5 text-muted">{topics[key].title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <PairEntry />
        <SkyLinks items={[
          { href: `/${locale}/comfort`, icon: "chat", name: pageCopy(locale, "/comfort").title },
          { href: `/${locale}/tarot/questions`, icon: "cards", name: pageCopy(locale, "/tarot/questions").title },
        ]} />
        {features.divinationBatch2 && (
          <section aria-labelledby="love-daily" className="flex flex-col gap-2.5">
            <h2 id="love-daily" className="serif px-1 text-lg font-semibold">{c.daily}</h2>
            <LoveCard />
          </section>
        )}
      </div>
    </main>
  );
}
