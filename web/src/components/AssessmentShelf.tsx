"use client";

import { PatternDialog } from "./PatternDialog";
import { patterns } from "@/i18n/patterns";
import Link from "next/link";
import { useRef, useState } from "react";
import { Arrow, Icon } from "@/components/icons";
import { ThemedArt } from "@/components/art/ThemedArt";
import { scratch, useApi, useBrowserValue } from "@/lib/hooks";
import { draftKey } from "@/lib/quizDraft";
import { quizFlow } from "@/i18n/quizFlow";
import { assess } from "@/i18n/assess";
import { fmt, useI18n } from "@/i18n/provider";
import { portrait } from "@/i18n/portrait";
import { useSession } from "@/lib/session";
import type { Portrait, QuizSummary } from "@/lib/types";

const icons = ["user","heart","lifebuoy","cloud","home","people","briefcase","sparkle","calendar","hash","compass","wheel"] as const;
const colors = ["#818cf8","#f472b6","#2dd4bf","#60a5fa","#fb923c","#a78bfa"];
const areas: Record<string,number> = { LOVE:1, PEOPLE:5, JAPAN_LIFE:7, WORK:6, FAMILY:4, SELF:0, EMOTION:3 };
type Item = typeof assess.en.items[number];

export function AssessmentShelf({ quizzes, loading, error, retry }: {
  quizzes:QuizSummary[]; loading:boolean; error:boolean; retry:()=>void;
}) {
  const {locale,href,t}=useI18n();
  const c=assess[locale];
  const multi=patterns[locale];
  const {user}=useSession();
  const mine=useApi<Portrait>(user?"/portrait":null,locale,String(user?.id)).data;
  const taken=new Set(mine?.areas.flatMap(a=>a.quizzes.filter(q=>q.latest).map(q=>q.slug)));
  const [active,activate]=useState<number|null>(null);
  const [group,setGroup]=useState(-1);
  const [query,setQuery]=useState("");
  const [mode,setMode]=useState(0);
  const [item,setItem]=useState<Item|null>(null);
  const [frequency,setFrequency]=useState(-1);
  const [answer,setAnswer]=useState(-1);
  const dialog=useRef<HTMLDialogElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const term=query.trim().normalize("NFKC").toLowerCase();
  const matches=(id:number,...words:string[])=>(group===-1||group===id)&&
    [c.groups[id],...words].join(" ").normalize("NFKC").toLowerCase().includes(term);
  const sets=mode===0||mode===3 ? multi.sets.filter(s=>matches(s.group,s.title,...s.axes.map(x=>x.name))) : [];
  const full=mode===2?[]:quizzes.filter(q=>(mode===0||(mode===3)===(q.kind==="SCALE"))&&matches(areas[q.area],q.direction,q.topic,q.title));
  const quick=mode===1||mode===3?[]:c.items.filter(i=>matches(i.group,i.topic,i.prompt));
  const setsForItem=(id:number)=>multi.sets.find(s=>s.group===id);
  const first=[c.rare,c.sometimes,c.often];
  const second=frequency===0?[c.want,c.na,c.skip]:[c.yes,c.unsure,c.no];
  const focus=()=>requestAnimationFrame(()=>heading.current?.focus());
  function start(i:Item){
    setItem(i);
    setFrequency(-1);
    setAnswer(-1);
    dialog.current?.showModal();
    focus();
  }
  const reset=()=>{setGroup(-1);setQuery("");setMode(0)};
  return <div className="assessment-view flex flex-col gap-4 [overflow-wrap:anywhere]">
    <div className="glass relative isolate overflow-hidden rounded-[26px] bg-linear-to-br from-indigo-300/25 to-teal-200/15 px-5 py-5">
      <ThemedArt name="icon-assess" width={124} height={124} className="feather-radial absolute top-1/2 right-1 -z-10 w-[34%] -translate-y-1/2" priority/>
      <div className="w-2/3">
        <h2 className="serif text-[21px] font-bold">{c.title}</h2>
        <p className="mt-1 text-xs text-muted">{c.note}</p>
        <button disabled={!quick.length} onClick={()=>{
          const pool=quick.length>1?quick.filter(i=>i!==item):quick;
          start(pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length]);
        }} className="mt-3 flex min-h-11 items-center gap-2 rounded-full bg-tab px-4 text-sm font-semibold text-[var(--bg)] disabled:hidden">
          <Icon name="sparkle" size={16}/>{c.random}
        </button>
      </div>
    </div>
    <Link href={href("/portrait")} className="glass-strong flex min-h-16 items-center gap-3 rounded-[22px] px-4 py-3">
      <Icon name="user" size={22} className="shrink-0 text-tab"/>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-[15px]">{portrait[locale].title}</b>
        <span className="text-[13px] leading-5 text-muted">{!user?portrait[locale].guest:mine?fmt(portrait[locale].seen,{n:mine.seen,total:mine.total}):""}</span>
      </span>
      <Icon name="chevronRight" size={16} className="shrink-0"/>
    </Link>
    {quizzes.map(q=><ResumeLink key={q.slug} quiz={q}/>)}
    <input type="search" aria-label={c.search} value={query} onChange={e=>setQuery(e.target.value)} placeholder={c.search} className="glass min-h-12 w-full rounded-2xl px-4 text-base placeholder:text-muted"/>
    <section>
      <div className="flex items-center justify-between px-1">
        <h2 className="text-lg font-semibold">{c.categories}</h2>
        <button className="min-h-11 px-2 text-sm text-tab" onClick={reset}>{group<0&&!term&&!mode?c.all:c.reset}</button>
      </div>
      <div className="glass grid grid-cols-4 gap-1 rounded-[24px] p-2">
        {c.groups.map((name,i)=><button key={name} aria-pressed={group===i}
          onClick={()=>{setGroup(group===i?-1:i);setMode(0)}}
          className="flex flex-col items-center gap-1.5 rounded-2xl px-0.5 py-2 text-[13px] font-medium aria-pressed:bg-[var(--chip-on)] aria-pressed:text-tab aria-pressed:ring-1 aria-pressed:ring-current">
          <span className="grid size-10 place-items-center rounded-2xl" style={{backgroundColor:colors[i%6]+"30"}}><Icon name={icons[i]} size={21}/></span>{name}
        </button>)}
      </div>
    </section>
    <div className="glass flex rounded-[22px] p-1">
      {[c.all,c.quiz,c.check,multi.mode].map((v,i)=><button key={v} aria-pressed={mode===i} onClick={()=>setMode(i)}
        className="mode-tab min-h-11 flex-1 rounded-[19px] px-1 text-sm aria-pressed:bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:text-tab">{v}</button>)}
    </div>
    <p className="px-1 text-sm leading-6 text-muted">{quizFlow[locale].guide[mode]}</p>
    <h2 aria-live="polite" className="px-1 text-lg font-semibold">{c.groups[group]??c.all} · {full.length+quick.length+sets.length}</h2>
    {mode!==2&&loading&&<p>{t.common.loading}</p>}
    {mode!==2&&error&&<button className="glass min-h-12 rounded-xl" onClick={retry}>{t.common.error} · {t.common.retry}</button>}
    {active!==null&&<PatternDialog group={active} close={()=>activate(null)}/>}
    {full.map(q=><Link key={q.slug} href={href('/quiz/'+q.slug)} className="glass flex items-center gap-3 rounded-[22px] p-4">
      <span className="serif grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--chip-on)] text-xl text-tab">{q.glyph}</span>
      <span className="flex flex-1 flex-col gap-1">
        <small className="text-tab">{q.kind==="SCALE"?multi.mode:c.quiz} · {q.topic}</small><b>{q.title}</b>
        <small className="text-muted">{fmt(t.common.questions,{n:q.questionCount})} · {fmt(t.common.minutes,{n:q.minutes})} · {t.common.free}{taken.has(q.slug)&&<span className="text-tab"> · {portrait[locale].done}</span>}</small>
      </span><Icon name="chevronRight" size={16}/>
    </Link>)}
    {sets.map(s=><button key={s.group} onClick={()=>activate(s.group)} className="glass flex items-center gap-3 rounded-[22px] p-4 text-left">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--chip-on)] text-tab"><Icon name={icons[s.group]}/></span>
      <span className="grid flex-1 gap-1">
        <small className="text-tab">{multi.mode} · {fmt(t.common.questions,{n:s.axes.reduce((n,x)=>n+x.items.length,0)})} · {t.common.free}</small>
        <b>{s.title}</b><small className="text-muted">{s.axes.map(x=>x.name).join(" · ")}</small>
      </span><Icon name="chevronRight" size={16}/>
    </button>)}
    <div className="quick-grid grid grid-cols-2 gap-3">
      {quick.map(i=><button key={i.topic} onClick={()=>start(i)} className="glass flex flex-col gap-2 rounded-[22px] p-4 text-left">
        <span className="flex items-center gap-1 text-xs text-tab"><Icon name={icons[i.group]} size={16}/>{c.groups[i.group]}</span>
        <b>{i.topic}</b><span className="text-[13px] leading-5 text-muted">{i.prompt}</span>
        <small className="mt-auto pt-1 text-tab">{c.check} · {fmt(t.common.questions,{n:2})}<Arrow /></small>
      </button>)}
    </div>
    {!sets.length&&!quick.length&&!full.length&&(mode===2||(!loading&&!error))&&<button className="glass rounded-2xl p-5" onClick={reset}>{c.none} · {c.reset}</button>}
    <p className="text-xs text-muted">{t.explore.assessNote}</p>
    <dialog ref={dialog} onClose={()=>{setFrequency(-1);setAnswer(-1)}} aria-labelledby="check-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(90vw,390px)] rounded-[28px] bg-[var(--bg)] p-6 text-ink backdrop:bg-black/45 backdrop:backdrop-blur-sm">
      {item&&<div className="flex flex-col gap-4">
        <div className="flex items-center justify-between text-sm text-tab">{c.check} · {item.topic}
          <button className="grid size-11 place-items-center" aria-label={c.close} onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
        </div>
        <h2 id="check-title" ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{item.prompt}</h2>
        <div aria-live="polite" className="flex flex-col gap-3">
          {answer<0?<><progress aria-label={c.check} value={frequency<0?0:1} max={2} className="h-1.5 w-full accent-[var(--tab-active)]"/><p>{frequency<0?'1/2 · '+c.frequency:'2/2 · '+(frequency===0?c.willing:c.useful)}</p>
            {(frequency<0?first:second).map((v,i)=><button key={v} className="glass min-h-12 rounded-2xl px-3" onClick={()=>{if(frequency<0)setFrequency(i);else setAnswer(i);focus()}}>{v}</button>)}
            {frequency>=0&&<button className="min-h-11 text-tab" onClick={()=>setFrequency(-1)}>{t.common.back}</button>}
          </>:<>
            <p>{c.choices} · {first[frequency]} / {second[answer]}</p>
            {(frequency!==0||answer===0)&&<>
              <b>{c.next}</b>
              {answer!==2&&<p>{item.tip}</p>}
              <p className="text-sm text-muted">{frequency===0?c.try:[c.keep,c.try,c.change][answer]}</p>
            </>}
            {quizzes.filter(q=>areas[q.area]===item.group && q.area!=="JAPAN_LIFE").map(q=>
              <Link key={q.slug} className="glass rounded-2xl p-3 text-center text-sm text-tab" href={href("/quiz/"+q.slug)}
                onClick={()=>dialog.current?.close()}>{q.kind==="SCALE"?multi.mode:c.quiz} · {q.title}<Arrow /></Link>)}
            {setsForItem(item.group)&&<button className="btn-primary" onClick={()=>{dialog.current?.close();activate(item.group)}}>{multi.mode} · {setsForItem(item.group)?.title}</button>}
            <button className="btn-primary px-2 text-sm" onClick={()=>dialog.current?.close()}>{quizFlow[locale].end}</button>
            <button className="min-h-11 text-tab" onClick={()=>{setAnswer(-1);focus()}}>{t.common.back}</button>
            <button className="glass min-h-12 rounded-2xl" onClick={()=>start(item)}>{c.again}</button>
          </>}
        </div>
        <small className="text-muted">{c.privacy} {c.note}</small>
      </div>}
    </dialog>
  </div>;
}

function ResumeLink({quiz}:{quiz:QuizSummary}) {
  const {locale,href}=useI18n();
  const present=useBrowserValue(()=>!!scratch.raw(draftKey(quiz.slug)));
  if(!present) return null;
  return <Link className="glass-strong flex min-h-14 items-center gap-3 rounded-2xl px-4 text-sm"
    href={href("/quiz/"+quiz.slug)}>
    <Icon name="bookmark" className="shrink-0 text-tab" size={18}/>
    <span className="flex-1">{quiz.title}</span>
    <strong className="text-tab">{quizFlow[locale].resume}<Arrow /></strong>
  </Link>;
}
