"use client";
import { useDayApi } from "@/lib/dayApi";

import { unlock } from "@/i18n/unlock";
import { Unlock } from "@/components/unlock/Unlock";
import { offerPath, type Offer } from "@/lib/unlock";
import { motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { FlipCard } from "@/components/divination/fx/FlipCard";
import { Curtain, Ritual, SHUFFLE } from "@/components/divination/fx/Shuffle";
import { Sparks } from "@/components/divination/fx/Sparks";
import fx from "@/components/divination/fx/fx.module.css";
import { reading } from "@/i18n/reading";
import { discovery } from "@/i18n/discovery";
import { fmt, useI18n } from "@/i18n/provider";
import { TopBar } from "@/components/shell/TopBar";
import { ResultExits } from "@/components/divination/ResultExits";
import { DetailRows, Keywords } from "@/components/divination/Detail";

import { api } from "@/lib/api";
import { TarotCardBack, TarotCardFace } from "@/components/tarot/TarotCardFace";
import { loadCard, sleep } from "@/lib/fresh";
import { features } from "@/lib/stage";
import type { TarotCard } from "@/lib/types";

type Spread = {day:string; sample:boolean; eligible:boolean; cards:TarotCard[]; notes:string[]};

export default function Page() {
  const {locale,href,t} = useI18n();
  const d = discovery[locale];
  const result = useDayApi<Spread>("/tarot/spread",locale);
  const offer = useDayApi<Offer>(features.membership ? offerPath("SPREAD") : null,locale);
  const [unlocked,celebrate] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const [open,reveal] = useState(0);
  const [index,select] = useState(0);
  const [busy,wait] = useState(false);
  const [failed,fail] = useState(false);
  const [round,next] = useState(0);
  const reduce = useReducedMotion();
  const s = result.data;
  const card = s?.cards[index];
  const summary = s?.cards.map((c,i) => d.positions[i]+" · "+c.name+" — "+c.keyword).join("\n");
  const combined = {
    "zh-Hans": "把「@」当作眼前的线索，留意「#」带来的感受。今天能用哪个小行动试试「%」？",
    en: "Notice @ in your situation. What feeling does # bring up? What small step could express % today?",
    ja: "今の状況を「@」から見て、「#」からどんな気持ちが生まれますか。「%」を小さな行動にするなら？",
    ko: "현재 상황에서 ‘@’에 주목해 보세요. ‘#’에서 어떤 감정이 떠오르나요? ‘%’을 작은 행동으로 옮긴다면?"
  }[locale].replace("@",s?.cards[0]?.keyword??"").replace("#",s?.cards[1]?.keyword??"").replace("%",s?.cards[2]?.keyword??"");
  function turnCard(i:number) {
    if (busy || i>open || i>=3) return;
    select(i);
    reveal(Math.max(open,i+1));
  }
  async function draw(){
    wait(true); fail(false);
    try {
      const [drawn] = await Promise.all([api<Spread>("/tarot/spread",{method:"POST",locale}),!reduce&&sleep(SHUFFLE)]);
      if (!reduce) await Promise.all(drawn.cards.map(c=>loadCard(c.number)));
      result.setData(drawn);
      reveal(0); select(0); next(round+1); celebrate(false);
      offer.reload();
    } catch { fail(true); result.reload(); offer.reload(); } finally { wait(false); }
  }
  return <main className="relative min-h-dvh overflow-x-clip pb-10">
    {busy && !reduce && <Ritual label={t.lenormand.drawing}/>}
    {round>0 && !busy && !reduce && <Curtain key={round}/>}
    <TopBar title={d.spread} backHref={href("/explore#tarot")}/>
    <div ref={top} className="flex scroll-mt-20 flex-col gap-4 px-4">
      {failed && <p role="alert">{t.common.error}</p>}
      {result.loading ? <p>{t.common.loading}</p> : !s ? <button className="btn-ghost glass" onClick={result.reload}>{t.common.retry}</button> : <>
        <h2 className="serif text-center text-xl text-accent">{s.sample ? d.sample : s.day}</h2>
        {s.sample && s.eligible && unlocked && <p role="status" className="text-center text-sm text-accent">{unlock[locale].unlocked}</p>}
        {s.sample && s.eligible && <button disabled={busy} className="btn-primary" onClick={draw}>{d.draw}</button>}
        <p className="text-center text-sm text-muted">{d.choose}</p>
        <div className="relative grid grid-cols-3 gap-2">{s.cards.map((c,i)=>
          <motion.button key={round+"-"+i} initial={reduce?false:{x:(1-i)*110,y:-24,scale:.8}} animate={{x:0,y:0,scale:1}} transition={{duration:.55,delay:i*.12+(round?.3:0),ease:[.2,.8,.2,1]}} disabled={i>open || busy} aria-pressed={open>0 && index===i} aria-current={i===open?"step":undefined}
            className="glass flex min-w-0 flex-col items-center gap-2 rounded-2xl py-3 text-sm [overflow-wrap:anywhere] disabled:opacity-55 aria-pressed:text-accent aria-[current=step]:ring-2 aria-[current=step]:ring-tab"
            onClick={()=>turnCard(i)}>
            <span>{d.positions[i]}</span>
            <span className="relative">
              {i===open && !busy && <span aria-hidden className={fx.beckon}/>}
              <FlipCard open={i<open} front={<TarotCardFace card={c} width={76}/>} back={<TarotCardBack width={76}/>} sparks="!w-[210px]"/>
            </span>
            {i<open ? <motion.span initial={reduce?false:{opacity:0}} animate={{opacity:1}} transition={{delay:.6}}>{c.name}</motion.span> : "·"}
          </motion.button>)}
          {open===3 && <Sparks delay={1.1}/>}</div>
        {open>0 && card && <motion.section key={index} initial={reduce?false:{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:.45,delay:.55}} className="glass rounded-[26px] p-5" aria-live="polite">
          <div className="flex items-center gap-4"><TarotCardFace card={card} width={76}/>
            <div><p className="text-sm text-accent">{d.positions[index]}</p><h2 className="serif text-xl">{card.name}</h2>{card.keyword}</div></div>
          <p className="my-4 leading-7">{card.meaning}</p>
          <Keywords words={card.keywords}/>
          <div className="mt-4"><DetailRows rows={[
            [[t.divination.card.watch, fmt(t.divination.card.theme,{theme:t.themes.SELF}), t.divination.card.act][index], s.notes[index]],
            [t.divination.card.scene, card.scene],
          ]}/></div>
          <p className="mt-3 text-accent">{d.reflect[[3,0,1][index]]}</p>
        </motion.section>}
        {open<3 && <button className="glass-strong rounded-3xl p-4 text-center" disabled={busy} onClick={()=>turnCard(open)}>
          <span className="block text-sm font-semibold text-tab" aria-live="polite">{open+1} / 3 · {d.positions[open]} →</span>
          <span className="serif mt-2 block text-lg">{reading[locale].prompts.ANY[open].ask}</span>
        </button>}
        {open===3 && <section className="glass rounded-[24px] p-5" aria-live="polite">
          <h2 className="font-semibold">{d.spread} · {s.sample ? d.sample : s.day}</h2>
          <p className="my-3 whitespace-pre-line text-sm leading-7 text-muted">{summary}</p>
          <p className="leading-7">{combined}</p>
        </section>}
        {s.sample && <p className="text-center text-sm text-muted">{d.member}</p>}
        {s.sample && !s.eligible && offer.data?.state==="LOCKED" && <Unlock offer={offer.data} reload={()=>{offer.reload();result.reload();}} back="/tarot/spread" update={o=>{
          offer.setData(o); result.reload(); celebrate(true);
          top.current?.scrollIntoView({behavior:reduce?"auto":"smooth"});
        }}/>}
        {!s.sample && open===3 && <ResultExits recommendation={null} journal={{kind:"SPREAD",label:d.spread+" · "+s.day,prompt:summary+"\n"+combined}}/>}
      </>}
      <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
    </div>
  </main>;
}
