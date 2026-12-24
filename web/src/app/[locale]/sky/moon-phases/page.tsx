import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { Method } from "@/components/sky/Method";
import { NextMoons } from "@/components/sky/MoonNow";
import { MoonShape } from "@/components/sky/MoonShape";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { When } from "@/components/sky/When";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { skyCopy } from "@/i18n/sky";
import { stars } from "@/i18n/stars";
import { metadataFor } from "@/lib/pageCopy";
import { moonCalendar } from "@/lib/skyNow";

export const generateMetadata = metadataFor("/sky/moon-phases");

export default function MoonPhasesPage({ params }: PageProps<"/[locale]/sky/moon-phases">) {
  return (
    <PublicPage params={params} path="/sky/moon-phases">
      <Calendar params={params} />
    </PublicPage>
  );
}

/** 今年和明年的新月、满月 */
async function Calendar({ params }: Pick<PageProps<"/[locale]/sky/moon-phases">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { now, years } = await moonCalendar();
  const t = getMessages(locale);
  const c = skyCopy[locale];
  const { signs } = stars[locale];
  return (
    <main className="min-h-dvh pb-4">
      <TopBar title={c.phases.name} backHref={`/${locale}/sky`} />
      <div className="flex flex-col gap-6 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.phasesLead}</p>
        <NextMoons made={now} moons={years.flatMap((y) => y.moons)} signs={signs} words={{ new: c.nextNew, full: c.nextFull, inSign: c.inSign }} />
        <nav aria-label={c.phases.name} className="grid grid-cols-2 gap-2.5">
          {years.map(({ year }) => <a key={year} href={`#y${year}`} className="btn-ghost glass">{c.year.replace("{y}", String(year))}</a>)}
        </nav>
        <div className="flex flex-col gap-2.5">
          {[[c.newMoon, c.newMoonText], [c.fullMoon, c.fullMoonText]].map(([name, text]) => (
            <section key={name} className="glass rounded-[22px] px-5 py-4">
              <h2 className="text-[15px] font-semibold">{name}</h2>
              <p className="mt-1 text-[15px] leading-7">{text}</p>
            </section>
          ))}
        </div>
        {years.map(({ year, moons }) => (
          <section key={year} aria-labelledby={`y${year}`} className="flex flex-col gap-2.5">
            <h2 id={`y${year}`} className="serif scroll-mt-4 px-1 text-lg font-semibold">{c.year.replace("{y}", String(year))}</h2>
            <div className="glass rounded-[22px]">
            <table className="w-full text-left text-[14px]">
              <thead className="text-[12px] text-muted">
                <tr>
                  <th scope="col" className="py-2.5 pl-5 pr-2 font-normal">{c.moon}</th>
                  <th scope="col" className="px-2 py-2.5 font-normal">{c.date}</th>
                  <th scope="col" className="py-2.5 pl-2 pr-5 font-normal">{c.sign}</th>
                </tr>
              </thead>
              <tbody>
                {moons.map((m) => (
                  <tr key={m.at} className="border-t border-[var(--glass-border)]">
                    <td className="py-2 pl-5 pr-2">
                      <span className="flex items-center gap-2">
                        <MoonShape angle={m.phase * 90} size={18} className="shrink-0" />
                        {c.phase[m.phase * 2]}
                      </span>
                    </td>
                    <td className="px-2 py-2.5"><When at={m.at} /></td>
                    <td className="py-2.5 pl-2 pr-5">{signs[m.sign]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>
        ))}
        <SkyLinks items={[
          { href: `/${locale}/sky`, icon: "moon", name: t.sky.today },
          { href: `/${locale}/sky/retrograde`, icon: "refresh", name: c.toRetro },
          { href: `/${locale}/zodiac`, icon: "orbit", name: c.signPages },
        ]} />
        <Method locale={locale} />
      </div>
    </main>
  );
}
