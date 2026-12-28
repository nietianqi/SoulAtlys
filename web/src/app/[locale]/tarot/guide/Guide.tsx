"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { AdSlot } from "@/components/AdSlot";
import { DetailRows, Keywords } from "@/components/divination/Detail";
import { TopBar } from "@/components/shell/TopBar";
import { TarotCardFace } from "@/components/tarot/TarotCardFace";
import { discovery } from "@/i18n/discovery";
import { notes } from "@/i18n/notes";
import { useI18n } from "@/i18n/provider";
import { stars } from "@/i18n/stars";
import { lesson } from "@/lib/divination";
import { useApi } from "@/lib/hooks";
import { cardPath, suitOf } from "@/lib/tarotCards";
import type { GuideCard, TarotCard } from "@/lib/types";

/** 列表需要的几项，由服务端放进网页。完整内容在每张牌自己的页面 */
export type GuideEntry = Pick<TarotCard, "code" | "number" | "roman" | "name" | "nameEn" | "keyword" | "keywords">;

const SUITS = [0, 1, 2, 3, 4];

/** children 是牌阵说明的入口，练习时不显示 */
export function Guide({ cards, children }: { cards: GuideEntry[]; children?: ReactNode }) {
  const { locale, t, href } = useI18n();
  const s = stars[locale];
  const [practice, toggle] = useState(false);
  return (
    <main className="min-h-dvh pb-8">
      <TopBar title={s.guide} backHref={href("/explore#tarot")} />
      <div className="flex flex-col gap-4 px-4">
        <div className="glass grid grid-cols-2 rounded-full p-1">
          {[s.browse, s.practice].map((name, i) => (
            <button key={name} type="button" aria-pressed={practice === Boolean(i)} onClick={() => toggle(Boolean(i))}
              className="min-h-11 rounded-full text-sm aria-pressed:bg-[var(--chip-on)] aria-pressed:font-bold aria-pressed:text-tab">
              {name}
            </button>
          ))}
        </div>
        <p className="text-center text-xs leading-5 text-muted">{t.common.entertainment} · {practice ? s.hint : s.desc}</p>
        {practice ? <Practice key={locale} /> : <Browse cards={cards} />}
        {/* 练习时下面是答题按钮，不放广告 */}
        <AdSlot ready={!practice} />
        {!practice && children}
        <Link href={href("/tarot/daily")} className="btn-ghost glass">{t.draw.title}</Link>
      </div>
    </main>
  );
}

function Browse({ cards }: { cards: GuideEntry[] }) {
  const { locale, href } = useI18n();
  const s = stars[locale];
  const names = discovery[locale].themes;
  // 0 是全部，1 到 5 依次是大牌和四个牌组
  const [suit, filter] = useState(0);
  const [query, search] = useState("");
  const word = query.trim().toLowerCase();
  const visible = cards.filter((c) => [c.name, c.nameEn, c.keyword, c.roman, ...c.keywords].some((v) => v.toLowerCase().includes(word)));
  const groups = SUITS.filter((g) => !suit || suit === g + 1).map((g) => ({ g, list: visible.filter((c) => suitOf(c.number) === g) })).filter(({ list }) => list.length);
  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
        {names.map((label, i) => (
          <button key={label} type="button" aria-pressed={suit === i} onClick={() => filter(i)} className="glass min-h-11 rounded-full px-3 text-sm leading-5 aria-pressed:text-accent aria-pressed:ring-1 sm:px-4">{label}</button>
        ))}
      </div>
      <input type="search" className="field" value={query} placeholder={s.find} aria-label={s.find} onChange={(e) => search(e.target.value)} />
      {!groups.length && <p role="status" className="p-5 text-center">{s.none}</p>}
      {groups.map(({ g, list }) => (
        <section key={g} aria-labelledby={`suit-${g}`} className="flex flex-col gap-2.5">
          <h2 id={`suit-${g}`} className="serif px-1 text-lg font-semibold">{names[g + 1]}</h2>
          <p className="px-1 text-sm leading-6 text-muted">{notes[locale].suits[g]}</p>
          <ul className="grid grid-cols-3 gap-2.5 lg:grid-cols-5">
            {list.map((card) => (
              <li key={card.code} className="flex">
                <Link href={href(cardPath(card.code))} prefetch={false} className="glass flex w-full flex-col items-center gap-1.5 rounded-[20px] px-1.5 pb-3 pt-2.5 text-center">
                  <TarotCardFace card={card} width={76} />
                  <span className="text-[14px] font-semibold leading-5 [overflow-wrap:anywhere]">{card.name}</span>
                  <span className="text-[12px] leading-4 text-muted">{card.keyword}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** 认牌练习：看牌选关键词。题目需要完整的牌义，开始练习时才去取 */
function Practice() {
  const { locale, t } = useI18n();
  const s = stars[locale];
  const guide = useApi<GuideCard[]>("/tarot/guide", locale);
  const [round, setRound] = useState<ReturnType<typeof lesson>>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [n, advance] = useState(0);
  const [ended, end] = useState(false);
  if (guide.loading) return <p className="p-6 text-center text-muted">{t.common.loading}</p>;
  if (!guide.data) return <button type="button" className="btn-ghost glass mx-auto" onClick={guide.reload}>{t.common.retry}</button>;

  const cards = guide.data;
  const start = () => {
    setRound(lesson(cards.map((c) => c.card)));
    advance(0);
    setAnswers([]);
    end(false);
  };
  const current = round[n];
  if (!current) return <button type="button" onClick={start} className="btn-primary">{s.start}</button>;

  const { card, question } = cards[current.index];
  const last = ended || answers.length === round.length;
  return (
    <section className="glass flex flex-col items-center gap-3 rounded-[28px] p-5 text-center">
      <span className="text-xs text-muted">{n + 1} / {round.length}</span>
      <TarotCardFace card={card} width={112} />
      <h2 className="serif text-xl font-semibold">{card.name}</h2>
      {!answers[n] ? (
        <div className="flex w-full flex-wrap justify-center gap-2">
          {current.choices.map((choice) => (
            <button key={choice} type="button" className="glass min-h-11 rounded-2xl px-4 text-sm font-medium" onClick={() => setAnswers([...answers, choice])}>{choice}</button>
          ))}
        </div>
      ) : (
        <>
          <p className="font-medium text-tab" role="status">{(answers[n] === card.keyword ? s.right : s.wrong) + " · "}{card.keyword}</p>
          <p className="text-sm leading-6">{card.meaning}</p>
          <Keywords words={card.keywords} />
          <p className="text-sm text-muted">{question}</p>
          <DetailRows rows={[[t.divination.card.scene, card.scene]]} />
          {last ? (
            <>
              <strong>{s.score} {answers.filter((a, i) => cards[round[i].index].card.keyword === a).length} / {answers.length}</strong>
              <button type="button" onClick={start} className="btn-primary w-full">{s.again}</button>
            </>
          ) : (
            <>
              <button type="button" className="btn-primary w-full" onClick={() => advance(n + 1)}>{s.next}</button>
              <button type="button" className="min-h-11 text-sm text-tab" onClick={() => end(true)}>{s.finish}</button>
            </>
          )}
        </>
      )}
    </section>
  );
}
