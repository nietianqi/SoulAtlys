import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LoveCard } from "@/components/love/LoveCard";
import { TopBar } from "@/components/shell/TopBar";
import { love } from "@/content/love";
import { isLocale } from "@/i18n/config";
import { discovery } from "@/i18n/discovery";
import { loveCopy } from "@/i18n/love";
import { PairEntry } from "@/components/pair/PairEntry";
import { LOVE_TOPICS } from "@/lib/love";
import { pageMetadata } from "@/lib/site";
import { features } from "@/lib/stage";

export async function generateMetadata({ params }: PageProps<"/[locale]/love">): Promise<Metadata> {
  const { locale } = await params;
  const l = isLocale(locale) ? locale : "zh-Hans";
  return pageMetadata(l, "/love", discovery[l].love, loveCopy[l].lead);
}

/** 恋爱专题：十类情境，下面是感情主题的每日一牌。不登录也能看 */
export default async function LovePage({ params }: PageProps<"/[locale]/love">) {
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
