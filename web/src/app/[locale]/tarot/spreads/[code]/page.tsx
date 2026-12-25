import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { SpreadGuides } from "@/components/tarot/SpreadGuides";
import { TarotCardBack } from "@/components/tarot/TarotCardFace";
import { sharedSpreads, spreadText } from "@/content/spreads";
import { yearText } from "@/content/spreads/year";
import { cards } from "@/content/tarot";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { tarotCards } from "@/i18n/tarotCards";
import { metadataFor, pageCopy } from "@/lib/pageCopy";
import { spreadPath } from "@/lib/spread";
import { comingYear } from "@/lib/skyNow";
import { features } from "@/lib/stage";
import { CARD_CODES, cardPath, spreadGuide, SPREADS, yearCard } from "@/lib/tarotCards";

type Props = Pick<PageProps<"/[locale]/tarot/spreads/[code]">, "params">;

const find = (code: string) => SPREADS.find((s) => s.code.toLowerCase() === code);

/** 正文直接写进网页，不先放在隐藏块里等脚本揭开；清单以外的地址等结果出来再回，状态码才对 */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return SPREADS.map(({ code }) => ({ code: code.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const spread = find((await params).code);
  return spread ? metadataFor(spreadGuide(spread.code))({ params }) : {};
}

export default async function SpreadGuidePage({ params }: PageProps<"/[locale]/tarot/spreads/[code]">) {
  const { locale, code } = await params;
  const spread = find(code);
  if (!isLocale(locale) || !spread) notFound();
  return (
    <PublicPage params={params} path={spreadGuide(spread.code)}>
      <main className="min-h-dvh pb-4">
        <Spread locale={locale} code={spread.code} size={spread.size} />
      </main>
    </PublicPage>
  );
}

/** 凯尔特十字的摆法：第 1 张在中间，第 2 张横在上面，3 到 6 围着它，7 到 10 在右边从下往上 */
const CROSS = ["2/2", "2/2", "3/2", "2/1", "1/2", "2/3", "4/4", "3/4", "2/4", "1/4"];

/** 每张牌放在哪里，数字和下面的说明对应 */
function Layout({ code, size }: { code: string; size: number }) {
  const cross = code === "CELTIC";
  const width = size > 5 ? 44 : 56;
  return (
    <div aria-hidden="true" className={cross ? "grid grid-cols-4 place-items-center gap-x-4 gap-y-1.5 pt-1" : "flex w-full max-w-[360px] flex-wrap justify-center gap-x-2 gap-y-1.5 pt-1"}>
      {Array.from({ length: size }, (_, i) => (
        <div key={i} style={cross ? { gridArea: CROSS[i] } : undefined} className={`flex flex-col items-center ${cross && i === 1 ? "z-10" : ""}`}>
          <div className={cross && i === 1 ? "rotate-90" : ""}><TarotCardBack width={width} /></div>
          <span className={`text-[12px] leading-5 text-accent ${cross && i < 2 ? (i ? "translate-x-7" : "-translate-x-7") : ""}`}>{i + 1}</span>
        </div>
      ))}
    </div>
  );
}

/** 一个牌阵怎么用。真正抽牌在 /tarot/spread/编号，这里谁都能看 */
function Spread({ locale, code, size }: { locale: Locale; code: string; size: number }) {
  const t = getMessages(locale);
  const c = tarotCards[locale];
  const { title, lead, positions, close } = sharedSpreads[locale].spreads[code];
  const [when, read, example] = spreadText[locale][code];
  const block = "glass w-full rounded-[22px] px-5 py-4";
  return (
    <>
      <TopBar title={title} backHref={`/${locale}/tarot/guide`} />
      <div className="flex flex-col items-center gap-4 px-4">
        <Layout code={code} size={size} />
        <p className="text-[13px] text-muted">{c.count.replace("{n}", String(size))}</p>
        <p className="serif px-2 text-center text-[18px] font-bold leading-8 [&:lang(ko)]:break-keep">{lead}</p>
        <section aria-labelledby="when" className={block}>
          <h2 id="when" className="text-[16px] font-semibold">{c.when}</h2>
          <p className="mt-1.5 text-[16px] leading-7">{when}</p>
        </section>
        <section aria-labelledby="places" className={block}>
          <h2 id="places" className="text-[16px] font-semibold">{c.places}</h2>
          <ol className="mt-2 flex flex-col gap-3">
            {positions.map(({ name, ask }, i) => (
              <li key={i} className="flex gap-3">
                {positions.length > 1 && <span aria-hidden="true" className="serif mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] text-accent ring-1 ring-[var(--glass-border)]">{i + 1}</span>}
                <span className="flex min-w-0 flex-col">
                  <b className="text-[15px]">{name || (code === "YEAR" ? c.year : c.week)}</b>
                  <span className="text-[15px] leading-7 text-muted">{ask}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="read" className={block}>
          <h2 id="read" className="text-[16px] font-semibold">{c.read}</h2>
          <p className="mt-1.5 text-[16px] leading-7">{read}</p>
        </section>
        {code === "YEAR" && <NewYear locale={locale} />}
        <section aria-labelledby="example" className={block}>
          <h2 id="example" className="text-[16px] font-semibold">{c.example}</h2>
          <p className="mt-1.5 text-[16px] leading-7">{example}</p>
        </section>
        <section aria-labelledby="close" className="w-full px-5 py-2 text-center">
          <h2 id="close" className="text-[13px] text-muted">{c.close}</h2>
          <p className="serif mt-1 text-[18px] font-bold leading-8 [&:lang(ko)]:break-keep">{close}</p>
        </section>
        {features.membership && (
          <Link href={`/${locale}${spreadPath(code)}`} className="btn-primary w-full"><Icon name="cards" size={18} />{c.start}</Link>
        )}
        <SkyLinks items={[
          { href: `/${locale}/tarot/questions`, icon: "chat", name: pageCopy(locale, "/tarot/questions").title },
          { href: `/${locale}/tarot/guide`, icon: "book", name: c.all },
        ]} />
        <SpreadGuides locale={locale} skip={code} />
        <p className="text-center text-[12px] leading-5 text-soft">{t.common.entertainment}</p>
      </div>
    </>
  );
}

/** 新年怎么用这个牌阵，和这一年的年度牌 */
async function NewYear({ locale }: { locale: Locale }) {
  const year = await comingYear();
  const { heading, steps, card, about } = yearText[locale];
  const n = yearCard(year);
  const { name, keywords } = cards[locale][n];
  const digits = [...String(year)];
  const fill = (text: string) => text.replaceAll("{year}", String(year)).replaceAll("{card}", name).replace("{n}", String(n))
    .replace("{sum}", `${digits.join(" + ")} = ${n}`).replace("{words}", keywords.join(locale === "en" || locale === "ko" ? ", " : "、"));
  return (
    <>
      <section aria-labelledby="new-year" className="glass w-full rounded-[22px] px-5 py-4">
        <h2 id="new-year" className="text-[16px] font-semibold">{heading}</h2>
        <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-[16px] leading-7 marker:text-accent">
          {steps.map((step) => <li key={step} className="pl-1">{step}</li>)}
        </ol>
      </section>
      <section aria-labelledby="year-card" className="glass w-full rounded-[22px] px-5 py-4">
        <h2 id="year-card" className="text-[16px] font-semibold">{fill(card)}</h2>
        <p className="mt-1.5 text-[16px] leading-7">{fill(about)}</p>
        <Link href={`/${locale}${cardPath(CARD_CODES[n])}`} className="mt-1 flex min-h-11 items-center gap-1.5 text-[15px] text-tab">{tarotCards[locale].title.replace("{name}", name)}<Icon name="chevronRight" size={16} className="shrink-0" /></Link>
      </section>
    </>
  );
}
