"use client";

import { useState } from "react";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";
import { TopBar } from "@/components/shell/TopBar";
import { ResultExits } from "@/components/divination/ResultExits";
import Link from "next/link";
import { features } from "@/lib/stage";
import { scratch } from "@/lib/hooks";

export default function Page() {
  const {locale,href,t} = useI18n();
  const d = discovery[locale];
  const [scene,choose] = useState(0);
  const [status,setStatus] = useState("");
  if (!features.divinationBatch2) return <Link href={href("/explore")}>{t.draw.title}</Link>;
  async function copy(){
    try { await navigator.clipboard.writeText(d.questions[scene]); setStatus(d.copied); }
    catch { setStatus(t.common.error); }
  }
  return <main className="min-h-dvh pb-10">
    <TopBar title={d.love} backHref={href("/explore#tarot")}/>
    <div className="flex flex-col gap-4 px-4">
      <div className="grid grid-cols-2 gap-2">{d.scenes.map((name,i)=>
        <button key={name} className="glass min-h-11 rounded-full aria-pressed:text-accent aria-pressed:ring-1" aria-pressed={scene===i} onClick={()=>{choose(i);setStatus("");}}>{name}</button>)}</div>
      <section className="glass rounded-[28px] p-6">
        <p className="text-sm text-accent">♡　{d.scenes[scene]}</p>
        <h2 className="serif my-5 select-text text-2xl leading-relaxed">{d.questions[scene]}</h2>
        <p className="mb-5 leading-7">{d.steps[scene]}</p>
        <button className="btn-ghost glass" onClick={copy}>{d.copy}</button> <span role="status">{status}</span>
      </section>
      <Link className="btn-primary" href={href("/tarot/daily")} onClick={()=>scratch.set("dailyTheme","LOVE")}>{t.draw.title}</Link>
      <div className="grid grid-cols-2 gap-2">{[["/lot?love=1",d.koi],["/match",t.match.title]].map(([path,name])=>
        <Link key={path} className="btn-ghost glass" href={href(path)}>{name}</Link>)}</div>
      <ResultExits recommendation={null} journal={{kind:"LOVE_PROMPT",label:d.love+" · "+d.scenes[scene],prompt:d.questions[scene]}} />
      <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
    </div>
  </main>;
}
