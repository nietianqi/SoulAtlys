"use client";
import { useDayApi } from "@/lib/dayApi";

import { useQuery } from "@/lib/talk";
import { useState } from "react";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";
import { TopBar } from "@/components/shell/TopBar";
import { AdSlot } from "@/components/AdSlot";
import { ResultExits } from "@/components/divination/ResultExits";
import { forecastChoice } from "@/lib/divination";
import { parse, scratch, useApi, useBrowserValue } from "@/lib/hooks";
import type { ZodiacSign } from "@/lib/types";

type Outlook = {start:string; end:string; sign:string; theme:string; overview:string; focus:string; love:string; work:string; step:string};

export default function Page() {
  const {locale,href,t} = useI18n();
  const d = discovery[locale];
  const list = useApi<ZodiacSign[]>("/zodiac",locale);
  const [sign, select] = useState("");
  const last = useBrowserValue(() => scratch.raw("outlookSign"));
  function pick(code: string) {
    scratch.set("outlookSign", code);
    select(code);
    const url = new URL(location.href);
    url.searchParams.set("sign", code);
    history.replaceState(history.state, "", url);
  }
  const [period, change] = useState(0);
  const query = useQuery();
  const requested = query?.get("sign");
  const code = forecastChoice(list.data ?? [], sign || requested, parse<string>(last));
  const result = useDayApi<Outlook>(code ? `/zodiac/${code}/outlook?period=${period ? "month":"week"}` : null,locale);
  const o = result.data;
  return <main className="min-h-dvh pb-10">
    <TopBar title={d.forecast} backHref={href("/explore#tarot")}/>
    <div className="flex flex-col gap-4 px-4">
      <div className="glass flex rounded-full p-1">{d.periods.map((p,i)=>
        <button key={p} aria-pressed={period===i} className="min-h-11 flex-1 rounded-full aria-pressed:bg-[var(--chip-on)] aria-pressed:text-accent" onClick={()=>change(i)}>{p}</button>)}</div>
      <div className="grid grid-cols-3 gap-2">{list.data?.map(s=>
        <button className="glass min-h-11 rounded-2xl text-sm aria-pressed:text-accent aria-pressed:ring-1" key={s.code} aria-pressed={code===s.code} onClick={()=>pick(s.code)}><span aria-hidden="true" className="serif mr-1 text-lg text-accent [font-variant-emoji:text]">{s.glyph}{"\uFE0E"}</span>{s.name}</button>)}</div>
      {list.error || result.error ? <button className="btn-ghost glass" onClick={list.error ? list.reload : result.reload}>{t.common.retry}</button> :
      !o || list.loading || result.loading ? <p>{t.common.loading}</p> : <>
        <section className="glass rounded-[26px] p-5">
          <p className="text-xs text-muted">{o.start} — {o.end}</p>
          <h2 className="serif mt-2 text-2xl">{o.sign} · {d.periods[period]}</h2>
          <p className="mt-4 text-sm text-accent">{t.divination.cycle}</p>
          <h3 className="serif text-xl">{o.theme}</h3>
          <p className="mt-1 leading-7">{o.overview}</p>
          {[[d.focus,o.focus],[t.lot.people,o.love],[t.lot.work,o.work],[t.lot.step,o.step]].map(([label,line])=>
            <div key={label} className="mt-4"><h3 className="text-sm text-accent">{label}</h3><p className="leading-7">{line}</p></div>)}
          <p className="mt-4 text-xs text-muted">{d.editorial}</p>
        </section>
        <ResultExits recommendation={null} journal={{kind:"OUTLOOK", label:o.sign+" · "+o.start+" — "+o.end, prompt:o.step}} />
      </>}
      <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
      <AdSlot ready={Boolean(o && !list.loading && !result.loading && !list.error && !result.error)} />
    </div>
  </main>;
}
