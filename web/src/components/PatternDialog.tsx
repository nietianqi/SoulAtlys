"use client";

import { useEffect, useRef, useState } from "react";
import { assess } from "@/i18n/assess";
import { patterns } from "@/i18n/patterns";
import { fmt, useI18n } from "@/i18n/provider";
import { quizFlow } from "@/i18n/quizFlow";
import { highlightPatterns, practiceOptions, summarizePatterns } from "@/lib/patterns";
import { Icon } from "./icons";
import { QuizReview, QuizSteps } from "./QuizReview";

export function PatternDialog({group,close}:{group:number;close:()=>void}) {
  const {locale,t}=useI18n();
  const c=patterns[locale];
  const a=assess[locale];
  const flow=quizFlow[locale];
  const set=c.sets.find(s=>s.group===group)!;
  const questions=set.axes.flatMap(x=>x.items);
  const total=questions.length;
  const sizes=set.axes.map(x=>x.items.length);
  const axisOf=set.axes.flatMap(x=>x.items.map(()=>x.name));
  const options=[a.rare,a.sometimes,a.often,c.na];
  const [answers,save]=useState<number[]>([]);
  const [index,move]=useState(-1);
  const [when,schedule]=useState(2);
  const [goal,choose]=useState<number|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const advancedAt=useRef(-Infinity);
  const reviewing=index===total;
  const finished=index===total+1;
  const report=summarizePatterns(answers,sizes);
  const pools=practiceOptions(answers,sizes);
  const {most,least,even}=highlightPatterns(answers,sizes);
  const names=(ids:number[])=>new Intl.ListFormat(locale).format(ids.map(i=>set.axes[i].name));
  const summary=even?[c.summary[2]]:most.length?[fmt(c.summary[0],{names:names(most)}),fmt(c.summary[1],{names:names(least)})]:[];
  // 和答题页一样：选完到下一题，忽略双击的第二下
  function answer(value:number,at:number) {
    if(at-advancedAt.current<300) return;
    advancedAt.current=at;
    const updated=answers.slice();
    updated[index]=value;
    save(updated);
    choose(null);
    schedule(2);
    move(updated.length===total?total:index+1);
  }
  function suggest(ids:number[]) {
    const previous=goal===null?-1:ids.indexOf(goal);
    choose(ids[(previous+1)%ids.length]);
    schedule(2);
  }
  const skipped=answers.filter(x=>x===3).length;
  const exit=()=>{
    if(!answers.length || finished || window.confirm(flow.close)) dialog.current?.close();
  };
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    dialog.current?.scrollTo(0,0);
    title.current?.focus({preventScroll:true});
  },[index]);
  return <dialog ref={dialog} onClose={e=>{if(!e.currentTarget.open)close()}}
    onCancel={e=>{e.preventDefault();exit()}} aria-labelledby="pattern-title"
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,430px)] overscroll-contain rounded-[28px] bg-bg p-5 text-ink backdrop:bg-black/45 backdrop:backdrop-blur-sm">
    <div className="flex items-center justify-between text-sm text-tab">
      {index<0?c.mode:set.title}
      <button className="grid size-11 shrink-0 place-items-center" aria-label={a.close} onClick={exit}><Icon name="close"/></button>
    </div>
    {index>=0&&<QuizSteps step={finished?2:reviewing?1:0}/>}
    <h2 id="pattern-title" ref={title} tabIndex={-1} className="serif my-4 text-xl font-semibold outline-none">
      {index<0?set.title:finished?t.quiz.resultTitle:reviewing?flow.review:questions[index]}
    </h2>
    {index<0 ? <div className="grid gap-4">
      <p className="text-sm leading-6">{flow.axes}</p>
      <ol className="glass divide-y divide-line rounded-2xl px-4">
        {set.axes.map((x,i)=><li key={x.name} className="flex items-center justify-between gap-3 py-3">
          <span><span className="mr-2 text-tab">0{i+1}</span>{x.name}</span>
          <small className="shrink-0 text-muted">{fmt(t.common.questions,{n:x.items.length})}</small>
        </li>)}
      </ol>
      <button className="btn-primary px-2 text-base tracking-normal" onClick={()=>move(0)}>{fmt(t.quiz.start,{n:total})}</button>
    </div> : reviewing ? <div className="grid gap-3">
      {skipped>0&&<p className="text-sm text-muted">{fmt(flow.skip,{n:skipped})}</p>}
      {!report&&<p role="alert" className="text-sm text-danger">{c.required}</p>}
      <QuizReview edit={move} rows={questions.map((prompt,i)=>({prompt,answer:options[answers[i]]}))}/>
      <div className="sticky bottom-0 -mx-5 grid bg-gradient-to-t from-bg via-bg/90 to-transparent px-5 pt-5 pb-3">
        <button disabled={!report} className="btn-primary px-2 text-base" onClick={()=>move(total+1)}>{c.report}</button>
      </div>
    </div> : !finished ? <div className="grid gap-3">
      <div className="flex justify-between text-sm text-muted"><span>{axisOf[index]}</span>{index+1} / {total}</div>
      <progress aria-label={c.mode} value={answers.length} max={total} className="h-1.5 w-full accent-[var(--tab-active)]"/>
      <p>{c.question}</p>
      {options.map((o,i)=><button key={o} aria-pressed={answers[index]===i}
        className="glass min-h-12 rounded-2xl aria-pressed:bg-[var(--chip-on)] aria-pressed:text-tab aria-pressed:ring-2"
        onClick={e=>answer(i,e.timeStamp)}>{o}</button>)}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-ghost glass px-2 text-sm" onClick={()=>move(index-1)}>{index===0?t.common.back:t.quiz.prev}</button>
        <button className="btn-primary px-1 text-sm tracking-normal" disabled={answers[index]===undefined}
          onClick={()=>move(answers.length===total?total:index+1)}>{index===total-1||answers.length===total?flow.review:t.quiz.next}</button>
      </div>
    </div> : report&&<div className="grid gap-3">
      {summary.length>0&&<section className="glass rounded-2xl p-4">
        {summary.map(line=><p key={line} className="text-[15px] leading-7">{line}</p>)}
      </section>}
      <p className="text-sm text-muted">{c.rate} · {c.pick}</p>
      <div className="grid gap-2">
        {pools.map((ids,i)=>ids.length>0&&<button key={i}
          className="glass flex min-h-12 items-center justify-between gap-2 rounded-2xl px-3 text-left text-sm text-tab"
          disabled={ids.length===1&&goal===ids[0]} onClick={()=>suggest(ids)}>
          <span>{c.actions[i]} ({ids.length})</span>
          {goal!==null&&ids.includes(goal)?ids.length>1?c.actions[2]:<Icon name="check" size={16}/>:<Icon name="chevronRight" size={16}/>}
        </button>)}
      </div>
      {goal!==null&&<section className="grid gap-3 rounded-2xl bg-[var(--chip-on)] p-4">
        <h3 className="text-sm font-semibold text-tab">{c.plan}</h3>
        <div className="flex flex-wrap gap-2">{flow.when.map((name,i)=>
          <button key={name} className="glass min-h-11 rounded-2xl px-3 text-sm aria-pressed:bg-tab aria-pressed:text-bg"
            aria-pressed={when===i} onClick={()=>schedule(i)}>{name}</button>)}</div>
        <p role="status">{flow.when[when]} · {questions[goal]}</p>
      </section>}
      {report.map((row,i)=><section className="glass rounded-2xl p-4" key={i}>
        <div className="flex justify-between gap-2"><b>{set.axes[i].name}</b>
          <span className="text-tab">{row.applicable?row.often+" / "+row.applicable:"—"}</span>
        </div>
        {!row.applicable&&<p className="text-sm text-muted">{c.empty}</p>}
        {row.responses.map((v,j)=>{
          const id=row.start+j;
          return <button key={id} disabled={v===3} aria-pressed={goal===id}
            className="mt-2 grid w-full gap-1 rounded-xl p-2 text-left text-sm disabled:opacity-65 aria-pressed:ring-1 aria-pressed:ring-current"
            onClick={()=>{
              choose(goal===id?null:id);
              schedule(2);
              if(goal!==id) dialog.current?.scrollTo(0,0);
            }}>
            <span>{questions[id]}</span><span className="text-tab">{options[v]} {goal===id?"✓ "+c.selected:v!==3?"＋":""}</span>
          </button>;
        })}
      </section>)}
      <button className="btn-primary px-2 text-base tracking-normal" onClick={exit}>{flow.end}</button>
      <button className="btn-ghost glass" onClick={()=>move(total)}>{c.edit}</button>
      <button className="min-h-11" onClick={()=>{if(window.confirm(flow.confirm)){save([]);choose(null);move(0)}}}>{c.restart}</button>
    </div>}
    <p className="mt-4 text-xs leading-5 text-muted">{c.note} {c.privacy} {a.privacy}</p>
  </dialog>;
}
