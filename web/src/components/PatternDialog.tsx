"use client";

import { useEffect, useRef, useState } from "react";
import { assess } from "@/i18n/assess";
import { patterns } from "@/i18n/patterns";
import { useI18n } from "@/i18n/provider";
import { summarizePatterns } from "@/lib/patterns";
import { Icon } from "./icons";

export function PatternDialog({group,close}:{group:number;close:()=>void}) {
  const {locale,t}=useI18n();
  const c=patterns[locale];
  const a=assess[locale];
  const set=c.sets.find(s=>s.group===group)!;
  const questions=set.axes.flatMap(x=>x.items);
  const options=[a.rare,a.sometimes,a.often,c.na];
  const [answers,save]=useState<number[]>([]);
  const [index,move]=useState(0);
  const [goal,choose]=useState<number|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const reviewing=index===9;
  const report=summarizePatterns(answers);
  useEffect(()=>{dialog.current?.showModal()},[]);
  useEffect(()=>{
    dialog.current?.scrollTo(0,0);
    title.current?.focus({preventScroll:true});
  },[index]);
  return <dialog ref={dialog} onClose={close} aria-labelledby="pattern-title"
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,430px)] rounded-[28px] bg-[var(--bg)] p-5 text-ink backdrop:bg-black/45 backdrop:backdrop-blur-sm">
    <div className="flex items-center justify-between text-sm text-tab">
      {c.mode} · {set.title}
      <button className="grid size-11 shrink-0 place-items-center" aria-label={a.close} onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
    </div>
    <h2 id="pattern-title" ref={title} tabIndex={-1} className="serif my-3 text-xl font-semibold outline-none">
      {reviewing?c.review:questions[index]}
    </h2>
    {!reviewing?<div className="grid gap-3">
      <div className="flex justify-between text-sm text-muted"><span>{set.axes[Math.floor(index/3)].name}</span>{index+1} / 9</div>
      <progress value={answers.length} max={9} className="h-1.5 w-full accent-[var(--tab-active)]"/>
      <p>{c.question}</p>
      {options.map((o,i)=><button key={o} aria-pressed={answers[index]===i}
        className="glass min-h-12 rounded-2xl aria-pressed:text-tab aria-pressed:ring-2"
        onClick={()=>{const updated=answers.slice();updated[index]=i;save(updated);choose(null)}}>{o}</button>)}
      {index===8&&answers.length===9&&!report&&<p role="alert" className="text-sm text-danger">{c.required}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-ghost glass" disabled={index===0} onClick={()=>move(index-1)}>{t.quiz.prev}</button>
        <button className="btn-primary" disabled={answers[index]===undefined||(index===8&&!report)} onClick={()=>move(index+1)}>{index===8?c.report:t.quiz.next}</button>
      </div>
    </div>:report&&<div className="grid gap-3">
      <p className="text-sm text-muted">{c.rate} · {c.pick}</p>
      {goal!==null&&<p role="status" className="rounded-2xl bg-[var(--chip-on)] p-4 text-tab">{c.goal} · {questions[goal]}</p>}
      {report.map((row,i)=><section className="glass rounded-2xl p-4" key={i}>
        <div className="flex justify-between gap-2"><b>{set.axes[i].name}</b>
          <span className="text-tab">{row.applicable?row.often+" / "+row.applicable:"—"}</span>
        </div>
        {!row.applicable&&<p className="text-sm text-muted">{c.empty}</p>}
        {row.responses.map((v,j)=>{
          const id=i*3+j;
          return <button key={id} disabled={v===3} aria-pressed={goal===id}
            className="mt-2 grid w-full gap-1 rounded-xl p-2 text-left text-sm disabled:opacity-65 aria-pressed:ring-1 aria-pressed:ring-current"
            onClick={()=>choose(goal===id?null:id)}>
            <span>{questions[id]}</span><span className="text-tab">{options[v]} {goal===id?"✓ "+c.selected:v!==3?"＋":""}</span>
          </button>;
        })}
      </section>)}
      <button className="btn-primary" onClick={()=>move(8)}>{c.edit}</button>
      <button className="btn-ghost glass" onClick={()=>{save([]);choose(null);move(0)}}>{c.restart}</button>
      <button className="min-h-11" onClick={()=>dialog.current?.close()}>{a.close}</button>
    </div>}
    <p className="mt-4 text-xs leading-5 text-muted">{c.note} {c.privacy} {a.privacy}</p>
  </dialog>;
}
