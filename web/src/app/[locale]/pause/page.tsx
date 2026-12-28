"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { Arrow, Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { useI18n } from "@/i18n/provider";
import { myGrowth } from "@/i18n/myGrowth";
import { pause } from "@/i18n/pause";
import { useSession } from "@/lib/session";
import { useApi, usePrivateVisit } from "@/lib/hooks";
import { api } from "@/lib/api";
import { hitsCrisis } from "@/lib/divination";
import { reflectionBody } from "@/lib/records";
import { uuid } from "@/lib/uuid";
import type { Mood } from "@/lib/talk";
import type { JournalSaved } from "@/lib/types";

type Week = { days: {date:string; mood?:number|null; feeling?:Mood|null; reflections:number}[]; recorded:number; reflections:number };

function Minute(){
  const {locale}=useI18n();
  const p=pause[locale];
  const [left,setLeft]=useState(60);
  const [running,run]=useState(false);
  const ticking=running && left>0;
  useEffect(()=>{
    if(!ticking) return;
    const timer=setInterval(()=>{
      if(document.hidden) return;
      setLeft(v=>Math.max(0,v-1));
    },1000);
    return ()=>clearInterval(timer);
  },[ticking]);
  const phase=Math.floor((60-left)/20);
  return <section className="glass grid gap-4 rounded-[28px] p-5 text-center">
    <h2 className="font-semibold">{p.pause}</h2>
    <div className="mx-auto grid size-40 place-items-center rounded-full bg-radial from-indigo-100 via-sky-200 to-indigo-400 text-indigo-950 shadow-lg">
      <svg viewBox="0 0 160 160" className="col-start-1 row-start-1 size-40 -rotate-90" aria-hidden="true">
        <circle cx="80" cy="80" r="74" fill="none" stroke="white" strokeWidth="3" pathLength="60" strokeDasharray={`${left} 60`}/>
      </svg>
      <span className="col-start-1 row-start-1 text-4xl font-light tabular-nums">{left===60?"01:00":"00:"+String(left).padStart(2,"0")}</span>
    </div>
    <p className="serif min-h-14 text-lg leading-7" aria-live="polite">{[p.observe,p.listen,p.touch,p.done][phase]}</p>
    {left>0 && <button className="btn-primary" onClick={()=>run(!running)}>{running?p.stop:left===60?p.begin:p.resume}</button>}
    {left<60 && <button className="btn-ghost glass" onClick={()=>{run(false);setLeft(60);}}>{p.reset}</button>}
  </section>;
}

function Review(){
  const {locale,href,t}=useI18n();
  const p=pause[locale];
  const state=useApi<Week>("/moods/week",locale);
  const week=state.data;
  if(state.loading) return <p>{t.common.loading}</p>;
  if(!week) return <button className="btn-ghost glass" onClick={state.reload}>{t.common.retry}</button>;
  return <section className="glass grid gap-4 rounded-[28px] p-5">
    <div className="flex justify-between"><h2 className="serif text-lg">{p.week}</h2><span className="text-xs text-muted">{week.days[0].date.slice(5)} — {week.days[6].date.slice(5)}</span></div>
    <div className="grid grid-cols-2 gap-2">
      {[[p.days,week.recorded+"/7"],[p.count,week.reflections]].map(([label,value])=><div key={label} className="glass rounded-2xl p-3 text-xs text-muted">{label}<strong className="mt-1 block text-2xl text-tab">{value}</strong></div>)}
    </div>
    <ol className="grid gap-2">{week.days.map(day=><li key={day.date} className="flex flex-wrap items-center gap-2 text-sm">
      <time dateTime={day.date}>{day.date.slice(5)}</time>
      <span className="flex gap-1" aria-hidden="true">{t.mood.levels.map((label,i)=><span key={label} className={`size-2.5 rounded-full ${day.mood===i?"bg-indigo-500":"bg-slate-400/20"}`}/>)}</span>
      {[day.mood!=null&&t.mood.levels[day.mood],day.feeling&&t.community.moods[day.feeling]].filter(Boolean).join(" · ")||p.missing}
      {day.reflections>0 && <span className="ml-auto text-xs text-tab">{p.reflect} × {day.reflections}</span>}
    </li>)}</ol>
    <p className="text-sm leading-6 text-muted">{week.recorded+week.reflections===0?p.empty:p.hint}</p>
    <Link className="btn-ghost glass" href={href("/journal/calendar")}>{t.home.journal}<Arrow /></Link>
  </section>;
}

export default function PausePage(){
  const {user,ready}=useSession();
  const visit=usePrivateVisit();
  return ready ? <PrivatePractice key={`${user?.id ?? "guest"}-${visit}`}/> : null;
}

function PrivatePractice(){
  const {locale,t,href}=useI18n();
  const {user,ready}=useSession();
  const p=pause[locale];
  const [tab,select]=useState(0);
  const [step,move]=useState(0);
  const [answers,write]=useState(["","","","",""]);
  const key=useRef("");
  const [busy,wait]=useState(false);
  const [failed,fail]=useState(false);
  const [saved,setSaved]=useState<JournalSaved>();
  const terms=useApi<{terms:string[]}>("/safety/terms",locale);
  const alert=saved?.crisis || hitsCrisis(answers.join("\n"),terms.data?.terms??[]);
  const valid=answers.some(x=>x.trim());
  function clear(){
    write(["","","","",""]);move(0);key.current="";fail(false);setSaved(undefined);
  }
  async function save(){
    if(!user || busy || !valid || saved) return;
    wait(true);fail(false);
    key.current ||= uuid();
    try{
      const result=await api<JournalSaved>("/entries",{method:"POST",locale,body:{
        clientKey:key.current,topic:"EMOTION",sourceKind:"REFLECTION",sourceLabel:p.reflect,
        ...reflectionBody(answers,p.prompts)
      }});
      setSaved(result);write(["","","","",""]);
    } catch {fail(true);} finally {wait(false);}
  }
  return <main className="min-h-dvh pb-10">
    <TopBar title={p.title} backHref={href("/")}/>
    <div className="grid grid-cols-1 gap-4 px-4">
      <div className="glass flex rounded-3xl p-1">{[p.reflect,p.pause,p.week].map((name,i)=>
        <button key={name} disabled={busy} aria-pressed={tab===i} className="min-h-12 flex-1 rounded-3xl px-1 text-sm aria-pressed:bg-[var(--chip-on)] aria-pressed:text-tab" onClick={()=>select(i)}>{name}</button>)}</div>
      {tab===0 && <section className="glass grid min-w-0 gap-4 rounded-[28px] p-5">
        {saved ? <>
          <h2 role="status">{p.saved}</h2>
          <Link className="btn-primary" href={href("/journal/"+saved.entry.id)}>{t.home.journal}<Arrow /></Link>
          <button className="btn-ghost glass" onClick={clear}>{p.reset}</button>
        </> : <>
          <p className="text-xs leading-5 text-muted">{p.private}</p>
          {ready && !user && <Link href={href("/login")} className="text-sm text-tab">{t.journal.loginFirst}<Arrow /></Link>}
          <div className="flex gap-1.5">{answers.map((x,i)=><button key={i} disabled={busy} aria-label={p.prompts[i]} aria-pressed={step===i}
            className="glass min-h-11 flex-1 rounded-2xl text-sm aria-pressed:text-tab aria-pressed:ring-1" onClick={()=>move(i)}>{i+1}{x.trim()?" ✓":""}</button>)}</div>
          {step<5 ? <>
            <label className="serif text-xl leading-8" htmlFor="thought">{p.prompts[step]}</label>
            <textarea autoComplete="off" id="thought" rows={4} className="field resize-none" maxLength={400} value={answers[step]}
              onChange={e=>{key.current="";fail(false);write(answers.map((x,i)=>i===step?e.target.value:x));}}/>
            <span className="text-right text-xs text-muted">{answers[step].length}/400</span>
            {step<4 && <button className="btn-primary" onClick={()=>move(step+1)}>{p.next}</button>}
            <button className="btn-ghost glass" disabled={!valid} onClick={()=>move(5)}>{p.preview}</button>
            {step===4&&!valid&&<p className="text-sm text-muted">{p.need}</p>}
          </> : <>
            {answers.map((x,i)=>x.trim()&&<div key={i}><h3 className="text-sm text-tab">{p.prompts[i]}</h3><p className="whitespace-pre-wrap wrap-anywhere">{x}</p></div>)}
            {user && <button className="btn-primary" disabled={busy} onClick={save}>{busy?t.common.loading:p.save}</button>}
            {failed && <p role="alert">{t.common.error}</p>}
          </>}
          {valid && <button className="min-h-11 text-sm text-muted" disabled={busy} onClick={clear}>{p.clear}</button>}
        </>}
      </section>}
      {tab===1 && <Minute/>}
      {tab===2 && (user?<Review key={user.id}/>:<Link href={href("/login")} className="btn-ghost glass">{t.journal.loginFirst}</Link>)}
      <Link href={href("/practice")} className="glass flex min-h-14 items-center gap-3 rounded-[22px] px-5 py-3">
        <span className="flex min-w-0 flex-1 flex-col"><span className="text-[15px] font-semibold">{myGrowth[locale].exercises}</span><span className="text-[13px] leading-5 text-muted">{myGrowth[locale].exercisesHint}</span></span>
        <Icon name="chevronRight" size={18} className="shrink-0 text-soft"/>
      </Link>
      <Link href={href("/help")} className={alert?"btn-primary order-first":"min-h-11 text-center text-sm text-muted"}>{t.common.help}</Link>
    </div>
  </main>;
}
