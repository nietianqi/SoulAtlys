"use client";

import { useState } from "react";
import { cardAsks } from "@/i18n/cardAsks";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";

type Model = {
  availability(): Promise<string>;
  create(): Promise<{prompt(text:string):Promise<string>; destroy():void}>;
};

async function pick(name:string,angle:number) {
  const model = (window as Window & {LanguageModel?: Model}).LanguageModel;
  if (!model || await model.availability() !== "available") return null;
  const session = await model.create();
  try {
    const options = cardAsks.reflect.slice(angle*2,angle*2+2);
    const reply = await session.prompt(`For ${name}, focus on "${cardAsks.angles[angle]}". Choose a reflection question. Reply only 1 or 2. 1) ${options[0]} 2) ${options[1]}`);
    return /^[12]$/.test(reply.trim()) ? Number(reply.trim())-1 : null;
  } finally { session.destroy(); }
}

export function CardReflection({name}:{name:string}) {
  const {locale,t} = useI18n();
  const d = discovery[locale];
  const [answer,set] = useState<{index:number; local:boolean}>();
  const [busy,wait] = useState(false);
  async function ask(angle:number){
    wait(true);
    const selected = await pick(name,angle).catch(()=>null);
    set({index:angle*2+(selected ?? 0), local:selected!==null});
    wait(false);
  }
  return <details className="glass rounded-3xl p-4">
    <summary className="cursor-pointer font-semibold">{d.ai} · {d.pilot}</summary>
    <p className="my-3 text-sm text-muted">{d.consent}</p>
    <div className="flex flex-wrap gap-2">{d.angles.map((x,i)=>
      <button key={x} className="glass min-h-11 rounded-full px-3 text-sm aria-pressed:text-accent" disabled={busy} aria-pressed={answer!==undefined && Math.floor(answer.index/2)===i} onClick={()=>ask(i)}>{x}</button>)}</div>
    <div role="status" className="mt-3">{busy ? t.common.loading : answer && <>
      <p className="text-xs text-muted">{answer.local ? d.ai : d.fallback}</p>{d.reflect[answer.index]}</>}</div>
  </details>;
}
