"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { StarField } from "@/components/art/StarField";
import { ThemedArt } from "@/components/art/ThemedArt";
import { TopBar } from "@/components/shell/TopBar";
import { Folded } from "@/components/tools/GuideFold";
import fx from "@/components/divination/fx/fx.module.css";
import { Ritual, SHUFFLE } from "@/components/divination/fx/Shuffle";
import { ThemeChips } from "@/components/tarot/ThemeChips";
import { ReadingSteps } from "@/components/tarot/ReadingSteps";
import { useI18n } from "@/i18n/provider";
import { choices } from "@/i18n/choices";
import { reading } from "@/i18n/reading";
import { api } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import { loadCard, markFresh, sleep } from "@/lib/fresh";
import { parse, scratch, useBrowserValue } from "@/lib/hooks";
import { readingTheme } from "@/lib/reading";
import { useReducedMotion } from "@/lib/reducedMotion";
import type { DailyCard, ThemeKey } from "@/lib/types";

export function DailyDraw({children}:{children?:ReactNode}) {
  const {t,href,locale}=useI18n();
  const router=useRouter();
  const copy=reading[locale];
  const reduce=useReducedMotion();
  const today=useDayApi<DailyCard>("/tarot/daily", locale);
  const stored=readingTheme(parse(useBrowserValue(()=>scratch.raw("dailyTheme"))));
  const [picked,setPicked]=useState<ThemeKey|null>();
  const theme=picked===undefined?stored:picked;
  const [guided,guide]=useState(false);
  const [angle,select]=useState(0);
  const [busy,wait]=useState(false);
  const [error,fail]=useState(false);
  const locked=useRef(false);
  // 离开后页面可能只是被隐藏，状态还在；隐藏和卸载都会执行清理
  const here=useRef(false);
  useEffect(()=>{
    here.current=true;
    return ()=>{here.current=false};
  },[]);
  const [casting,cast]=useState(false);
  const [,move]=useTransition();
  const retry=today.error && today.error.code!=="NOT_DRAWN";
  const drawn=!!today.data;
  const [compare,setCompare]=useState(false);
  const paths=choices[locale];
  const mode=compare?paths:copy;
  const prompts=mode.prompts[theme??"ANY"];
  function stage(next:boolean){
    guide(next);
    fail(false);
    window.scrollTo(0,0);
  }

  async function reveal(focus:number|null){
    if(locked.current||today.loading||retry)return;
    locked.current=true;
    wait(true);
    fail(false);
    const ritual=!drawn&&!reduce;
    cast(ritual);
    try {
      // Browsing questions never spends a draw. The server owns the daily card.
      const request=today.data??api<DailyCard>("/tarot/daily",{method:"POST",body:{theme},locale});
      const [data]=await Promise.all([request,ritual&&sleep(SHUFFLE)]);
      if(ritual)await loadCard(data.card.number);
      if(!drawn)today.setData(data);
      scratch.set("dailyTheme",theme);
      scratch.set("readingFocus",{date:data.date,code:data.card.code,theme,angle:focus,compare:focus!==null&&compare});
      // 洗牌途中已经离开就不再跳转，牌留着，下次进来直接看
      if(!here.current){
        cast(false);
        return;
      }
      if(ritual)markFresh(data.date);
      // The ritual screen leaves in the same commit that shows the result.
      move(()=>{
        router.push(href("/tarot/daily/result"));
        cast(false);
      });
    } catch {
      cast(false);
      fail(true);
      today.reload();
    } finally {
      locked.current=false;
      wait(false);
    }
  }

  return <main className="relative flex min-h-dvh flex-col overflow-hidden">
    <div className="sky-band absolute inset-x-0 top-0 h-[480px] bg-[linear-gradient(180deg,var(--hero-from),var(--hero-to)_72%,transparent)]"/>
    <StarField count={145} className="h-[420px]"/>
    <TopBar title={t.draw.title} backHref={href("/explore#tarot")} onDark onBack={guided?()=>{if(!busy)stage(false)}:undefined}/>
    <div className="relative z-10 flex flex-1 flex-col px-5 pt-3 pb-[max(22px,env(safe-area-inset-bottom))]">
      <div className="text-white"><ReadingSteps step={guided?1:0}/></div>
      <section key={String(guided)} className={`text-center ${guided?fx.rise:""}`}>
        <h2 id="ask" className="serif mt-7 text-balance text-2xl font-semibold text-white">{guided?copy.title:t.draw.ask}</h2>
        <p className="mx-auto mt-2 mb-5 max-w-sm text-sm leading-6 text-white/85">{guided?mode.hint:t.draw.hint}</p>
        {!guided?<div inert={busy}>
          <ThemeChips value={theme} onChange={setPicked} labelId="ask"/>
          <ThemedArt name="draw-stage" width={380} height={320} className="feather-radial mx-auto mt-3 w-full max-w-[340px]" priority/>
        </div>:<>
          <div className="mx-auto mb-3 flex max-w-sm rounded-full bg-indigo-950/40 p-1">
            {[paths.normal,paths.title].map((label,i)=><button key={label} disabled={busy} aria-pressed={compare===!!i}
              className="min-h-11 flex-1 rounded-full text-sm text-white aria-pressed:bg-amber-100 aria-pressed:text-indigo-950"
              onClick={()=>setCompare(!!i)}>{label}</button>)}
          </div>
          <div role="group" aria-labelledby="ask" className="mx-auto grid max-w-sm grid-cols-3 items-start gap-2 py-4">
            {mode.angles.map((label,i)=><button key={label} disabled={busy} aria-pressed={angle===i} onClick={()=>select(i)}
              style={{"--from":`${(1-i)*85}px`,transform:angle===i?"translateY(-10px)":`translateY(5px) rotate(${(i-1)*5}deg)`} as CSSProperties}
              className={`${fx.deal} group flex min-w-0 flex-col items-center gap-3`}>
              <span aria-hidden className="relative grid aspect-[.625] w-full max-w-[103px] place-items-center rounded-xl border border-[#dabb7b] bg-[radial-gradient(ellipse,#505b9a,#131936)] text-amber-100 shadow-lg ring-amber-100 group-aria-pressed:ring-2 group-aria-pressed:shadow-[0_0_25px_#f3d19970]">
                <span className="absolute inset-1.5 grid place-items-center rounded-lg border border-amber-200/60">
                  <span className="grid aspect-square w-[83%] place-items-center rounded-full border border-amber-100/60 text-3xl">{["☉","☾","✧"][i]}</span>
                </span>
                <span className="absolute top-3 text-xs">✦</span><span className="absolute bottom-3 font-serif text-xs">{["I","II","III"][i]}</span>
              </span>
              <span className="rounded-full bg-[#252e59] px-2 py-1 text-sm text-white group-aria-pressed:bg-amber-100 group-aria-pressed:font-bold group-aria-pressed:text-indigo-950">{label}</span>
            </button>)}
          </div>
          <div className="glass-strong my-6 rounded-3xl p-5" aria-live="polite">
            <span className="text-sm text-tab">{theme?t.themes[theme]:t.draw.title} · {mode.angles[angle]}</span>
            <p className="serif mt-2 text-balance text-xl leading-8">{prompts[angle].ask}</p>
          </div>
        </>}
      </section>
      <div className="mt-auto flex flex-col items-center gap-2 pt-4">
        {(error||retry)&&<p role="alert" className="text-sm text-danger">{t.common.error}</p>}
        <button disabled={busy||today.loading} className="btn-primary w-full max-w-sm" onClick={()=>retry?today.reload():guided?reveal(angle):stage(true)}>
          {busy||today.loading?t.common.loading:retry?t.common.retry:!guided?copy.steps[1]:drawn?t.draw.view:copy.reveal}
        </button>
        {!retry&&<button className="min-h-11 text-sm font-semibold text-tab" disabled={busy||today.loading} onClick={()=>guided?stage(false):reveal(null)}>
          {guided?t.result.changeTheme:drawn?t.draw.view:copy.quick}
        </button>}
        <p className="text-center text-xs leading-5 text-muted">{t.draw.footer} · {t.draw.onePerDay}</p>
      </div>
    </div>
    <Folded value={guided}>{children}</Folded>
    {casting&&<Ritual label={t.lenormand.drawing}/>}
  </main>;
}
