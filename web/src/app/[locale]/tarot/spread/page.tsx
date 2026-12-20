"use client";

import { growth } from "@/i18n/growth";
import Link from "next/link";
import { useState } from "react";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";
import { TopBar } from "@/components/shell/TopBar";
import { ResultExits } from "@/components/divination/ResultExits";
import { useApi } from "@/lib/hooks";
import { api } from "@/lib/api";
import { TarotCardFace } from "@/components/tarot/TarotCardFace";
import { features } from "@/lib/stage";
import type { TarotCard } from "@/lib/types";

type Spread = {day:string; sample:boolean; eligible:boolean; cards:TarotCard[]};

export default function Page() {
  const {locale,href,t} = useI18n();
  const d = discovery[locale];
  const result = useApi<Spread>("/tarot/spread",locale);
  const [open,reveal] = useState(0);
  const [index,select] = useState(0);
  const [busy,wait] = useState(false);
  const [failed,fail] = useState(false);
  const s = result.data;
  const card = s?.cards[index];
  async function draw(){
    wait(true); fail(false);
    try {
      result.setData(await api<Spread>("/tarot/spread",{method:"POST",locale}));
      reveal(0); select(0);
    } catch { fail(true); result.reload(); } finally { wait(false); }
  }
  return <main className="min-h-dvh pb-10">
    <TopBar title={d.spread} backHref={href("/explore#tarot")}/>
    <div className="flex flex-col gap-4 px-4">
      {failed && <p role="alert">{t.common.error}</p>}
      {result.loading ? <p>{t.common.loading}</p> : !s ? <button className="btn-ghost glass" onClick={result.reload}>{t.common.retry}</button> : <>
        <h2 className="serif text-center text-xl text-accent">{s.sample ? d.sample : s.day}</h2>
        <p className="text-center text-sm text-muted">{d.choose}</p>
        <div className="grid grid-cols-3 gap-2">{s.cards.map((c,i)=>
          <button key={i} disabled={i>open || busy} aria-pressed={open>0 && index===i} className="glass flex flex-col items-center gap-2 rounded-2xl py-3 text-sm disabled:opacity-55 aria-pressed:ring-1 aria-pressed:text-accent"
            onClick={()=>{select(i); reveal(Math.max(open,i+1));}}>
            <span>{d.positions[i]}</span>
            {i<open ? <TarotCardFace card={c} width={68}/> : <span className="grid h-28 w-16 place-items-center rounded-lg border border-amber-200 bg-linear-to-br from-indigo-950 to-indigo-700 text-xl text-amber-100">✧</span>}
            {i<open ? c.name : "·"}
          </button>)}</div>
        {open>0 && card && <section className="glass rounded-[26px] p-5" aria-live="polite">
          <div className="flex items-center gap-4"><TarotCardFace card={card} width={76}/>
            <div><p className="text-sm text-accent">{d.positions[index]}</p><h2 className="serif text-xl">{card.name}</h2>{card.keyword}</div></div>
          <p className="mt-4 leading-7">{card.meaning}</p><p className="mt-2 text-accent">{d.reflect[[3,0,1][index]]}</p>
        </section>}
        {s.sample && <p className="text-center text-sm text-muted">{d.member}</p>}
        {s.sample && !s.eligible && features.membership && <Link className="btn-ghost glass" href={href("/growth")}>{growth[locale].title}</Link>}
        {s.sample && s.eligible && <button disabled={busy} className="btn-primary" onClick={draw}>{d.draw}</button>}
        {!s.sample && open===3 && <ResultExits recommendation={null} journal={{kind:"SPREAD",label:d.spread+" · "+s.day,prompt:d.reflect[1]}}/>}
      </>}
      <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
    </div>
  </main>;
}
