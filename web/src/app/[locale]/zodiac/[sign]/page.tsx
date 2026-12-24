import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Orb } from "@/components/divination/fx/Orb";
import { Icon, type IconName } from "@/components/icons";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { Fill, When, ZoneNote } from "@/components/sky/When";
import { CuspLookup } from "@/components/zodiac/CuspLookup";
import { SignExits } from "@/components/zodiac/SignExits";
import { SignGrid } from "@/components/zodiac/SignGrid";
import { Week } from "@/components/zodiac/Week";
import { signTexts } from "@/content/zodiac";
import type { SignText } from "@/content/zodiac/types";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { skyCopy } from "@/i18n/sky";
import { stars } from "@/i18n/stars";
import { dateRange, zodiacCopy } from "@/i18n/zodiac";
import { metadataFor } from "@/lib/pageCopy";
import { sunStayNow } from "@/lib/sky";
import { thisWeek } from "@/lib/skyNow";
import { features } from "@/lib/stage";
import { RULERS, SIGN_GLYPHS, SIGN_SLUGS, signIndex } from "@/lib/zodiac";

type Props = Pick<PageProps<"/[locale]/zodiac/[sign]">, "params">;

export function generateStaticParams() {
  return SIGN_SLUGS.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sign } = await params;
  return signIndex(sign) < 0 ? {} : metadataFor(`/zodiac/${sign}`)({ params });
}

export default function SignPage({ params }: PageProps<"/[locale]/zodiac/[sign]">) {
  return (
    <Suspense fallback={null}>
      <Page params={params} />
    </Suspense>
  );
}

async function Page({ params }: Props) {
  const { locale, sign } = await params;
  const index = signIndex(sign);
  if (!isLocale(locale) || index < 0) notFound();
  return (
    <PublicPage params={params} path={`/zodiac/${sign}`}>
      <main className="relative min-h-dvh overflow-x-clip pb-4">
        <Sign locale={locale} index={index} />
      </main>
    </PublicPage>
  );
}

const SECTIONS: { key: Exclude<keyof SignText, "lead" | "question">; icon: IconName }[] = [
  { key: "traits", icon: "sparkle" },
  { key: "misread", icon: "chat" },
  { key: "love", icon: "heart" },
  { key: "people", icon: "people" },
  { key: "work", icon: "briefcase" },
  { key: "money", icon: "lock" },
  { key: "tired", icon: "cloud" },
  { key: "withThem", icon: "pair" },
];

/** 一个星座的全部内容：先一句话说清楚，再看这一周，然后是性格和相处，最后查日期交界 */
async function Sign({ locale, index }: { locale: Locale; index: number }) {
  const { now, week } = await thisWeek();
  const t = getMessages(locale);
  const c = zodiacCopy[locale];
  const { signs, bodies } = stars[locale];
  const name = signs[index];
  const own = (text: string) => text.replaceAll("{sign}", name);
  const text = signTexts[locale][index];
  const range = dateRange(index, locale);
  const stay = sunStayNow(index, now);
  const facts = [
    [t.divination.facts.element, c.elements[index % 4]],
    [t.divination.facts.mode, c.modes[index % 3]],
    [t.divination.facts.ruler, bodies[RULERS[index]]],
  ];
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_60%_at_50%_20%,rgba(120,136,230,0.26),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_20%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={name} backHref={`/${locale}/zodiac`} />
      <div className="relative flex flex-col items-center gap-4 px-4">
        <div aria-hidden="true" className="-mt-6">
          <Orb className="size-[92px] [font-variant-emoji:text]">{SIGN_GLYPHS[index]}</Orb>
        </div>
        <p className="text-[13px] text-muted">{range}</p>
        <p className="serif px-2 text-center text-[19px] font-bold leading-8 [&:lang(ko)]:break-keep">{text.lead}</p>
        <Week locale={locale} sign={index} week={week} />
        <dl className="glass grid w-full grid-cols-3 divide-x divide-[var(--glass-border)] rounded-[22px] py-3 text-center">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 px-1.5">
              <dt className="text-[12px] text-muted">{label}</dt>
              <dd className="mt-0.5 text-[14px] font-semibold [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
        {SECTIONS.map(({ key, icon }) => (
          <section key={key} aria-labelledby={key} className={`${key === "withThem" ? "glass-strong" : "glass"} w-full rounded-[22px] px-5 py-4`}>
            <h2 id={key} className="flex items-center gap-2 text-[14px] font-semibold text-muted">
              <Icon name={icon} size={icon === "sparkle" ? 13 : 17} className="shrink-0 text-accent" />
              {own(c[key])}
            </h2>
            <p className="mt-1.5 text-[16px] leading-7">{text[key]}</p>
          </section>
        ))}
        <section aria-labelledby="question" className="w-full px-5 py-2 text-center">
          <h2 id="question" className="text-[13px] text-muted">{c.question}</h2>
          <p className="serif mt-1 text-[18px] font-bold leading-8 [&:lang(ko)]:break-keep">{text.question}</p>
        </section>
        <section aria-labelledby="when" className="glass flex w-full flex-col gap-3 rounded-[22px] px-5 py-4">
          <h2 id="when" className="text-[16px] font-semibold">{own(c.when)}</h2>
          <p className="text-[15px] leading-7">
            {own(c.whenText).replace("{range}", range)}{" "}
            <Fill text={c.whenNow} with={{ from: <When at={stay.start} as="full" />, to: <When at={stay.end} as="full" /> }} />
          </p>
          <h3 className="text-[14px] font-semibold">{c.cusp}</h3>
          <CuspLookup sign={index} words={{ year: c.cuspYear, go: c.cuspGo, range: c.cuspRange, bad: c.cuspBad }} />
          <p className="text-[13px] leading-6 text-muted">{c.cuspNote} <ZoneNote text={skyCopy[locale].zone} /></p>
        </section>
        <div className="w-full">
          <SkyLinks items={[
            { href: `/${locale}/chart`, icon: "orbit", name: c.chart },
            ...(features.divinationBatch2 ? [{ href: `/${locale}/match`, icon: "pair" as const, name: c.match }] : []),
            { href: `/${locale}/sky`, icon: "moon", name: c.sky },
          ]} />
        </div>
        <SignExits code={SIGN_SLUGS[index].toUpperCase()} name={name} question={text.question} />
        <nav aria-labelledby="others" className="flex w-full flex-col gap-2.5">
          <h2 id="others" className="serif px-1 text-lg font-semibold">{c.others}</h2>
          <SignGrid locale={locale} skip={index} />
        </nav>
        <p className="text-center text-[12px] leading-5 text-soft">{t.common.entertainment}</p>
      </div>
    </>
  );
}
