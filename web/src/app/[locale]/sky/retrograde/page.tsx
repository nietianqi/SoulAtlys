import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { Method } from "@/components/sky/Method";
import { MercuryNow } from "@/components/sky/MoonNow";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { When } from "@/components/sky/When";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { skyCopy } from "@/i18n/sky";
import { stars } from "@/i18n/stars";
import { metadataFor } from "@/lib/pageCopy";
import type { Retrograde } from "@/lib/sky";
import { retrogradeCalendar } from "@/lib/skyNow";

export const generateMetadata = metadataFor("/sky/retrograde");

export default function RetrogradePage({ params }: PageProps<"/[locale]/sky/retrograde">) {
  return (
    <PublicPage params={params} path="/sky/retrograde">
      <Calendar params={params} />
    </PublicPage>
  );
}

/** 水星现在有没有逆行、什么时候开始和结束，以及其他行星的逆行。不拿逆行吓人 */
async function Calendar({ params }: Pick<PageProps<"/[locale]/sky/retrograde">, "params">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { now, planets } = await retrogradeCalendar();
  const t = getMessages(locale);
  const c = skyCopy[locale];
  const { signs, bodies } = stars[locale];
  const [mercury, ...others] = planets;
  const table = (list: Retrograde[], as: "full" | "date") => (
    <ul className="divide-y divide-[var(--glass-border)]">
      {list.map((r) => (
        <li key={r.start} className="flex flex-col gap-0.5 py-3 text-[15px]">
          <span><span className="mr-2 text-[12px] text-muted">{c.begins}</span><When at={r.start} as={as} /></span>
          <span><span className="mr-2 text-[12px] text-muted">{c.ends}</span><When at={r.end} as={as} /></span>
          <span className="text-[13px] text-muted">{r.from === r.to ? signs[r.from] : c.span.replace("{a}", signs[r.from]).replace("{b}", signs[r.to])}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <main className="min-h-dvh pb-4">
      <TopBar title={t.sky.retro} backHref={`/${locale}/sky`} />
      <div className="flex flex-col gap-6 px-4">
        <p className="glass-strong rounded-[26px] px-5 py-5 text-[17px] font-semibold leading-8">
          <MercuryNow made={now} list={mercury.list} words={{ yes: c.mercuryYes, no: c.mercuryNo }} />
        </p>
        <section aria-labelledby="mercury" className="flex flex-col gap-2.5">
          <h2 id="mercury" className="serif px-1 text-lg font-semibold">{c.mercury}</h2>
          <div className="glass rounded-[22px] px-5 py-1">{table(mercury.list, "full")}</div>
        </section>
        <section className="glass rounded-[22px] px-5 py-4">
          <h2 className="text-[15px] font-semibold">{c.what}</h2>
          <p className="mt-1 text-[15px] leading-7">{c.whatText}</p>
        </section>
        <section className="glass rounded-[22px] px-5 py-4">
          <h2 className="text-[15px] font-semibold">{c.doing}</h2>
          <ul className="mt-1 list-disc pl-5 text-[15px] leading-7 marker:text-accent">{c.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
          <p className="mt-2 text-[14px] leading-6 text-muted">{c.calm}</p>
        </section>
        <section aria-labelledby="others" className="flex flex-col gap-2.5">
          <h2 id="others" className="serif px-1 text-lg font-semibold">{c.others}</h2>
          {others.map(({ planet, list }, i) => (
            <section key={planet} className="glass rounded-[22px] px-5 pb-1 pt-4">
              <h3 className="text-[15px] font-semibold">{bodies[i + 3]}</h3>
              <p className="text-[13px] text-muted">{c.themes[i + 1]}</p>
              {table(list, "date")}
            </section>
          ))}
        </section>
        <SkyLinks items={[
          { href: `/${locale}/sky`, icon: "moon", name: t.sky.today },
          { href: `/${locale}/sky/moon-phases`, icon: "calendar", name: c.toPhases },
          { href: `/${locale}/zodiac`, icon: "orbit", name: c.signPages },
        ]} />
        <Method locale={locale} />
      </div>
    </main>
  );
}
