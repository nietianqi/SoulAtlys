import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailRows, Keywords } from "@/components/divination/Detail";
import { Icon } from "@/components/icons";
import { PublicPage } from "@/components/seo/PublicPage";
import { TopBar } from "@/components/shell/TopBar";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { Angles } from "@/components/tarot/Angles";
import { TarotCardFace } from "@/components/tarot/TarotCardFace";
import { sharedSpreads } from "@/content/spreads";
import { cards, cardText, feelings } from "@/content/tarot";
import { isLocale, type Locale } from "@/i18n/config";
import { discovery } from "@/i18n/discovery";
import { getMessages } from "@/i18n/messages";
import { notes } from "@/i18n/notes";
import { tarotCards } from "@/i18n/tarotCards";
import { metadataFor } from "@/lib/pageCopy";
import { CARD_CODES, cardPath, related, suitOf } from "@/lib/tarotCards";

type Props = Pick<PageProps<"/[locale]/tarot/cards/[code]">, "params">;

/** 正文直接写进网页，不先放在隐藏块里等脚本揭开；清单以外的地址等结果出来再回，状态码才对 */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return CARD_CODES.map((code) => ({ code }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return CARD_CODES.includes(code) ? metadataFor(cardPath(code))({ params }) : {};
}

export default async function CardPage({ params }: PageProps<"/[locale]/tarot/cards/[code]">) {
  const { locale, code } = await params;
  const index = CARD_CODES.indexOf(code);
  if (!isLocale(locale) || index < 0) notFound();
  return (
    <PublicPage params={params} path={cardPath(code)}>
      <main className="relative min-h-dvh overflow-x-clip pb-4">
        <Card locale={locale} index={index} />
      </main>
    </PublicPage>
  );
}

/** 一句可以说出口的话，加上各语言的引号 */
const quote = (locale: Locale, line: string) => (locale === "ja" ? `「${line}」` : `“${line}”`);

/** 一张牌的全部内容。这里不放广告：网址能看出是哪张牌，而我们答应过抽到的牌不会给广告方 */
function Card({ locale, index }: { locale: Locale; index: number }) {
  const t = getMessages(locale);
  const c = tarotCards[locale];
  const deck = cards[locale];
  const card = deck[index];
  const [lead, upright, reversed, love, work] = cardText[locale][card.code];
  const [look, ask] = feelings[locale][card.code];
  const suit = suitOf(card.number);
  const suitName = discovery[locale].themes[suit + 1];
  const rank = suit ? (card.number - 22) % 14 : -1;
  const near = rank < 0 ? c.nearMajor : rank > 9 ? c.nearCourt : c.nearNumber.replace("{word}", sharedSpreads[locale].combo.numbers[rank]);
  const at = (code: string) => `/${locale}${cardPath(code)}`;
  const beside = [
    { card: deck[(index + 77) % 78], label: c.prev, back: true },
    { card: deck[(index + 1) % 78], label: c.next, back: false },
  ];
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(70%_60%_at_50%_30%,rgba(120,136,230,0.26),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_30%,rgba(220,182,117,0.16),transparent_70%)]" />
      <TopBar title={card.name} backHref={`/${locale}/tarot/guide`} />
      <div className="relative flex flex-col items-center gap-4 px-4">
        <TarotCardFace card={card} width={156} />
        <p className="text-[13px] text-muted">{suitName}{card.nameEn !== card.name && <> · <span lang="en">{card.nameEn}</span></>}</p>
        <p className="serif px-2 text-center text-[19px] font-bold leading-8 [&:lang(ko)]:break-keep">{lead}</p>
        <Keywords words={[card.keyword, ...card.keywords]} />
        <Angles label={c.pick} items={[
          { key: "LOVE", name: t.themes.LOVE, lines: [card.themes.LOVE, love] },
          { key: "WORK", name: t.themes.WORK, lines: [card.themes.WORK, work] },
          { key: "PEOPLE", name: t.themes.PEOPLE, lines: [card.themes.PEOPLE] },
          { key: "SELF", name: t.themes.SELF, lines: [card.themes.SELF] },
        ]} />
        <section aria-labelledby="upright" className="glass w-full rounded-[22px] px-5 py-4">
          <h2 id="upright" className="text-[16px] font-semibold">{c.upright}</h2>
          <p className="mt-1.5 text-[16px] leading-7">{card.meaning}</p>
          <p className="mt-1.5 text-[16px] leading-7">{upright}</p>
        </section>
        <section aria-labelledby="reversed" className="glass w-full rounded-[22px] px-5 py-4">
          <h2 id="reversed" className="text-[16px] font-semibold">{c.reversed}</h2>
          <p className="mt-1.5 text-[16px] leading-7">{reversed}</p>
          <p className="mt-2 text-[13px] leading-6 text-muted">{c.reversedNote}</p>
        </section>
        <section aria-labelledby="feel" className="glass w-full rounded-[22px] px-5 py-4">
          <h2 id="feel" className="text-[16px] font-semibold leading-snug [&:lang(ko)]:break-keep">{c.feel.replace("{name}", card.name)}</h2>
          <p className="mb-3 mt-1.5 text-[14px] leading-6 text-muted">{c.feelNote}</p>
          <DetailRows rows={[[c.feelLook, look], [c.feelAsk, quote(locale, ask)]]} />
        </section>
        <div className="glass w-full rounded-[22px] px-5 py-4">
          <DetailRows rows={[
            [t.divination.card.scene, card.scene],
            [t.divination.card.watch, card.watch],
            [t.divination.card.act, card.act],
          ]} />
        </div>
        <section aria-labelledby="question" className="w-full px-5 py-2 text-center">
          <h2 id="question" className="text-[13px] text-muted">{c.question}</h2>
          <p className="serif mt-1 text-[18px] font-bold leading-8 [&:lang(ko)]:break-keep">{card.question}</p>
        </section>
        <nav aria-label={c.order} className="grid w-full grid-cols-2 gap-2.5">
          {beside.map(({ card: other, label, back }) => (
            <Link key={other.code} href={at(other.code)} className={`glass flex min-h-14 items-center gap-1.5 rounded-[20px] px-3 py-2 ${back ? "" : "justify-end text-right"}`}>
              {back && <Icon name="chevronLeft" size={18} className="shrink-0" />}
              <span className="flex min-w-0 flex-col">
                <span className="text-[12px] text-muted">{label}</span>
                <span className="text-[14px] font-semibold text-balance [overflow-wrap:anywhere]">{other.name}</span>
              </span>
              {!back && <Icon name="chevronRight" size={18} className="shrink-0" />}
            </Link>
          ))}
        </nav>
        <section aria-labelledby="near" className="flex w-full flex-col gap-2.5">
          <h2 id="near" className="serif px-1 text-lg font-semibold">{c.near}</h2>
          <p className="px-1 text-[14px] leading-6 text-muted">{near}</p>
          <ul className="grid grid-cols-3 gap-2.5">
            {related(card.code).map((code) => {
              const other = deck[CARD_CODES.indexOf(code)];
              return (
                <li key={code} className="flex">
                  <Link href={at(code)} className="glass flex w-full flex-col items-center gap-2 rounded-[20px] px-2 py-3 text-center text-[13px] font-semibold leading-5 text-balance [overflow-wrap:anywhere]">
                    <TarotCardFace card={other} width={72} />
                    {other.name}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="px-1 text-[13px] leading-6 text-muted">{notes[locale].suits[suit]}</p>
        </section>
        <div className="w-full">
          <SkyLinks items={[
            { href: `/${locale}/tarot/daily`, icon: "sparkle", name: c.draw, note: c.drawNote },
            { href: `/${locale}/tarot/guide`, icon: "book", name: c.all },
          ]} />
        </div>
        <p className="text-center text-[12px] leading-5 text-soft">{t.common.entertainment}</p>
      </div>
    </>
  );
}
