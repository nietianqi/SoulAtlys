import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { Method } from "@/components/sky/Method";
import { BackNow, MoonNow, NextMoons } from "@/components/sky/MoonNow";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { skyTexts } from "@/content/sky";
import { isLocale } from "@/i18n/config";
import { discovery } from "@/i18n/discovery";
import { getMessages } from "@/i18n/messages";
import { skyCopy } from "@/i18n/sky";
import { stars } from "@/i18n/stars";
import { metadataFor } from "@/lib/pageCopy";
import { moonToday, retrogradeCalendar } from "@/lib/skyNow";

export const generateMetadata = metadataFor("/sky");

export default function SkyPage({ params }: PageProps<"/[locale]/sky">) {
  return (
    <PublicPage params={params} path="/sky">
      <Sky params={params} />
    </PublicPage>
  );
}

/** 今天的天象：月亮在哪个星座、什么时候换、下一次新月满月、哪些行星在逆行 */
async function Sky({ params }: Pick<PageProps<"/[locale]/sky">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [{ now, moves, angles, moons }, back] = await Promise.all([moonToday(), retrogradeCalendar()]);
  const t = getMessages(locale);
  const c = skyCopy[locale];
  const { signs, bodies } = stars[locale];
  const { moonIn } = skyTexts[locale];
  return (
    <main className="min-h-dvh pb-4">
      <TopBar title={t.sky.today} backHref={`/${locale}/explore#tarot`} />
      <div className="flex flex-col gap-6 px-4">
        <MoonNow made={now} moves={moves} angles={angles} signs={signs} texts={Object.fromEntries(moves.map((m) => [m.sign, moonIn[m.sign]]))}
          words={{ moonIn: c.moonIn, until: c.until, lit: c.lit, shifts: c.shifts, to: c.to, phase: c.phase }} />
        <NextMoons made={now} moons={moons} signs={signs} words={{ new: c.nextNew, full: c.nextFull, inSign: c.inSign }} />
        <section aria-labelledby="back" className="glass flex flex-col gap-2 rounded-[22px] px-5 py-4">
          <h2 id="back" className="text-[15px] font-semibold">{c.backNow}</h2>
          <BackNow made={back.now} planets={back.planets.map(({ list }, i) => ({ name: bodies[i + 2], list }))} words={{ none: c.backNone, until: c.backUntil }} />
        </section>
        <SkyLinks items={[
          { href: `/${locale}/sky/moon-phases`, icon: "calendar", name: c.toPhases },
          { href: `/${locale}/sky/retrograde`, icon: "refresh", name: c.toRetro },
          { href: `/${locale}/zodiac`, icon: "orbit", name: c.signPages },
        ]} />
        <section aria-labelledby="guide" className="flex flex-col gap-2.5">
          <h2 id="guide" className="serif px-1 text-lg font-semibold">{c.guide}</h2>
          <p className="px-1 text-sm leading-6 text-muted">{c.guideNote}</p>
          <dl className="glass flex flex-col gap-4 rounded-[22px] px-5 py-4">
            {signs.map((sign, i) => (
              <div key={sign}>
                <dt className="text-[15px] font-semibold">{sign}</dt>
                <dd className="text-[14px] leading-6 text-muted">{moonIn[i]}</dd>
              </div>
            ))}
          </dl>
        </section>
        <SkyLinks items={[{ href: `/${locale}/chart`, icon: "moon", name: `${c.own} · ${discovery[locale].chart}`, note: c.ownNote }]} />
        <Method locale={locale} />
      </div>
    </main>
  );
}
