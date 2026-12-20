"use client";
import { discovery } from "@/i18n/discovery";

import { useState } from "react";
import Link from "next/link";
import { TopBar } from "@/components/shell/TopBar";
import { TarotCardFace } from "@/components/tarot/TarotCardFace";
import { stars } from "@/i18n/stars";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";
import { lesson } from "@/lib/divination";
import type { GuideCard } from "@/lib/types";

export default function Guide() {
  const { locale, t, href } = useI18n();
  const s = stars[locale];
  const guide = useApi<GuideCard[]>("/tarot/guide", locale);
  return (
    <main className="min-h-dvh pb-8">
      <TopBar title={s.guide} backHref={href("/explore#tarot")} />
      {guide.loading ? <p className="p-6">{t.common.loading}</p> : guide.data ?
        <Study key={locale} cards={guide.data} /> :
        <button className="btn-ghost glass mx-auto" onClick={guide.reload}>{t.common.retry}</button>}
    </main>
  );
}

function Study({ cards }: { cards: GuideCard[] }) {
  const { locale, t, href } = useI18n();
  const s = stars[locale];
  const [suit, filter] = useState(0);
  const [practice, toggle] = useState(false);
  const [query, search] = useState("");
  const [index, choose] = useState(0);
  const [round, setRound] = useState<ReturnType<typeof lesson>>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [n, advance] = useState(0);
  const current = round[n];
  const visible = cards.filter(({ card: c }) => (!suit || suit === (c.number < 22 ? 1 : 2 + Math.floor((c.number-22)/14))) && [c.name, c.nameEn, c.keyword, c.roman].some(v => v.toLowerCase().includes(query.trim().toLowerCase())));
  const selected = practice ? cards[current?.index] : visible[index];
  const last = round.length > 0 && answers.length === round.length;
  const start = () => {
    setRound(lesson(cards.map(c => c.card)));
    advance(0);
    setAnswers([]);
    toggle(true);
  };
  return (
    <div className="flex flex-col gap-4 px-4">
      <div className="glass grid grid-cols-2 rounded-full p-1">
        {[s.browse, s.practice].map((name, i) =>
          <button key={name} className="min-h-11 rounded-full text-sm aria-pressed:font-bold aria-pressed:text-tab aria-pressed:bg-[var(--chip-on)]"
            aria-pressed={practice === Boolean(i)} onClick={() => toggle(Boolean(i))}>{name}</button>)}
      </div>
      <p className="text-center text-xs leading-5 text-muted">{t.common.entertainment} · {practice ? s.hint : s.desc}</p>
      {!practice && <div className="flex flex-wrap gap-2">{discovery[locale].themes.map((label,i)=>
        <button className="glass min-h-11 rounded-full px-3 text-sm aria-pressed:text-accent aria-pressed:ring-1" key={label} aria-pressed={suit===i} onClick={()=>{filter(i);choose(0);}}>{label}</button>)}</div>}
      {!practice && <input type="search" className="field" value={query} placeholder={s.find} aria-label={s.find} onChange={e => { search(e.target.value); choose(0); }} />}
      {practice && !current && <button onClick={start} className="btn-primary">{s.start}</button>}
      {selected ? (
        <section className="glass flex flex-col items-center gap-3 rounded-[28px] p-5 text-center">
          {practice && <span className="text-xs text-muted">{n + 1} / 3</span>}
          <TarotCardFace card={selected.card} width={112} />
          <h1 className="serif text-xl font-semibold">{selected.card.name}</h1>
          {practice && current && !answers[n] ? (
            <div className="flex w-full flex-wrap justify-center gap-2">
              {current.choices.map(choice => <button key={choice} className="glass min-h-11 rounded-2xl px-4 text-sm font-medium" onClick={() => setAnswers([...answers, choice])}>{choice}</button>)}
            </div>
          ) : <>
            <p className="font-medium text-tab" role="status">{practice && (answers[n] === selected.card.keyword ? s.right : s.wrong) + " · "}{selected.card.keyword}</p>
            <p className="text-sm leading-6">{selected.card.meaning}</p>
            <p className="text-sm text-muted">{selected.question}</p>
            {practice && (last ? <>
              <strong>{s.score} {answers.filter((a, i) => cards[round[i].index].card.keyword === a).length} / 3</strong>
              <button onClick={start} className="btn-primary w-full">{s.again}</button>
            </> : <button className="btn-primary w-full" onClick={() => advance(n + 1)}>{s.next}</button>)}
          </>}
        </section>
      ) : !practice && <p className="p-5 text-center">{s.none}</p>}
      {!practice && <div className="grid grid-cols-2 gap-2">
        {visible.map(({ card }, i) => <button key={card.code} aria-pressed={i === index} className="glass flex min-h-14 items-center gap-2 rounded-2xl px-3 text-left text-sm aria-pressed:ring-1 aria-pressed:ring-tab"
          onClick={() => { choose(i); window.scrollTo(0, 0); }}>
          <span className="serif text-xs text-accent">{card.roman}</span>{card.name}
        </button>)}
      </div>}
      <Link href={href("/tarot/daily")} className="btn-ghost glass">{t.draw.title}</Link>
    </div>
  );
}
