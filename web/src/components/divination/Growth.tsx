"use client";

import Link from "next/link";
import {useState} from "react";
import {useI18n} from "@/i18n/provider";
import {growth} from "@/i18n/growth";
import {useApi} from "@/lib/hooks";
import {api,ApiError} from "@/lib/api";
import {useSession} from "@/lib/session";
import {uuid} from "@/lib/uuid";

type Status={enabled:boolean;active:boolean;manage:boolean;cancelEnd:boolean;pending:boolean;until:string;ai:boolean;remaining:number};
type Turn={question:string;answer:string};

export function Growth({card}:{card?:string}){
  const {locale,t,href}=useI18n();
  const g=growth[locale];
  const {user,ready}=useSession();
  const state=useApi<Status>(user?"/growth":null,locale);
  const [busy,wait]=useState(false);
  const [error,fail]=useState("");
  const [history,save]=useState<Turn[]>([]);
  const [question,ask]=useState("");
  const [consent,agree]=useState(false);
  const s=state.data;
  async function payment(action:string){
    wait(true);fail("");
    try {
      const {url}=await api<{url:string}>("/growth/"+action,{method:"POST",locale});
      if(action==="refresh" || url===location.origin+href("/growth")) state.reload();
      else if(["https://checkout.stripe.com","https://billing.stripe.com"].includes(new URL(url).origin)) location.assign(url);
      else fail(t.common.error);
    } catch {fail(t.common.error);} finally {wait(false);}
  }
  async function send(){
    if(!s || !consent || !question.trim() || busy) return;
    wait(true);fail("");
    try {
      const reply=await api<{answer:string;remaining:number}>("/growth/reading",{method:"POST",locale,
        body:{id:uuid(),card,question,history:history.slice(-4),consent}});
      save([...history,{question,answer:reply.answer}]);ask("");
      state.setData({...s,remaining:reply.remaining});
    } catch(e){
      if(e instanceof ApiError && e.code==="HELP") location.assign(href("/help"));
      else {fail(t.common.error);state.reload();}
    } finally {wait(false);}
  }
  return <section className="glass flex flex-col gap-3 rounded-3xl p-5">
    <h2 className="serif text-xl">{card?g.ai:g.title}</h2>
    {!card && <><p>{g.price}</p><p className="text-sm text-muted">{g.perks}</p></>}
    {error && <p role="alert">{error}</p>}
    {!ready || state.loading ? t.common.loading : !user ? <Link className="btn-ghost glass" href={href("/login")}>{g.login}</Link> :
      !s ? <button onClick={state.reload}>{t.common.retry}</button> : <>
      {s.active && <>
        <p className="text-sm text-accent">{g.until} {new Date(s.until).toLocaleString(locale)} · {g.left} {s.remaining}/60</p>
        {s.cancelEnd && <p>{g.off}</p>}
      </>}
      {card ? !s.ai ? <p>{g.offline}</p> : !s.active ? <Link className="btn-ghost glass" href={href("/growth")}>{g.title}</Link> : <>
        <p className="text-xs text-muted">{g.caution}</p>
        {history.map((turn,i)=><div key={i} className="wrap-anywhere whitespace-pre-wrap text-sm leading-6">
          <p className="mb-2 rounded-2xl bg-[var(--chip-on)] p-3">{turn.question}</p>{turn.answer}</div>)}
        <label className="text-sm"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/> {g.consent}</label>
        <textarea className="field" maxLength={300} disabled={busy} value={question} onChange={e=>ask(e.target.value)} placeholder={g.ask} />
        <button className="btn-primary" disabled={busy||!question.trim()||!consent||s.remaining===0} onClick={send}>{busy?t.common.loading:g.send}</button>
        <button disabled={busy} onClick={()=>{save([]);ask("");agree(false);}}>{g.clear}</button>
      </> : <>
        {s.pending && <p>{g.processing}</p>}
        {s.manage ? <button className="btn-primary" disabled={busy} onClick={()=>payment("portal")}>{g.manage}</button> :
          !s.active && (s.enabled ? <button className="btn-primary" disabled={busy} onClick={()=>payment("checkout")}>{s.pending?g.resume:g.subscribe}</button> : <p>{g.closed}</p>)}
        {(s.enabled||s.manage||s.pending) && <button className="btn-ghost glass" disabled={busy} onClick={()=>payment("refresh")}>{g.refresh}</button>}
      </>}
    </>}
  </section>;
}
