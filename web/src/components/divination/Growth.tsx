"use client";

import Link from "next/link";
import {useState} from "react";
import {useI18n} from "@/i18n/provider";
import {growth} from "@/i18n/growth";
import {useApi} from "@/lib/hooks";
import {api,ApiError} from "@/lib/api";
import {useSession} from "@/lib/session";
import {uuid} from "@/lib/uuid";
import {useDayApi} from "@/lib/dayApi";
import {offerPath,unlockError,type Offer} from "@/lib/unlock";
import {unlock} from "@/i18n/unlock";
import {Unlock} from "@/components/unlock/Unlock";

type Status={enabled:boolean;active:boolean;manage:boolean;cancelEnd:boolean;pending:boolean;until:string;ai:boolean;remaining:number};
type Turn={question:string;answer:string};

/** 会员页；给了 card 时是今天这张牌的 AI 追问，给了 draw 时是解读这一副牌阵 */
export function Growth({card,draw,back="/tarot/daily/result"}:{card?:string;draw?:number;back?:string}){
  return card || draw ? <Chat card={card} draw={draw} back={back}/> : <Plan/>;
}

function Plan(){
  const {locale,t,href}=useI18n();
  const g=growth[locale];
  const {user,ready}=useSession();
  const state=useApi<Status>(user?"/growth":null,locale);
  const [busy,wait]=useState(false);
  const [error,fail]=useState("");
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
  return <section className="glass flex flex-col gap-3 rounded-3xl p-5">
    <h2 className="serif text-xl">{g.title}</h2>
    <p>{g.price}</p><p className="text-sm text-muted">{g.perks}</p>
    {error && <p role="alert">{error}</p>}
    {!ready || state.loading ? t.common.loading : !user ? <Link className="btn-ghost glass" href={href("/login")}>{g.login}</Link> :
      !s ? <button onClick={state.reload}>{t.common.retry}</button> : <>
      {s.active && <>
        <p className="text-sm text-accent">{g.until} {new Date(s.until).toLocaleString(locale)} · {g.left} {s.remaining}/60</p>
        {s.cancelEnd && <p>{g.off}</p>}
      </>}
      {s.pending && <p>{g.processing}</p>}
      {s.manage ? <button className="btn-primary" disabled={busy} onClick={()=>payment("portal")}>{g.manage}</button> :
        !s.active && (s.enabled ? <button className="btn-primary" disabled={busy} onClick={()=>payment("checkout")}>{s.pending?g.resume:g.subscribe}</button> : <p>{g.closed}</p>)}
      {(s.enabled||s.manage||s.pending) && <button className="btn-ghost glass" disabled={busy} onClick={()=>payment("refresh")}>{g.refresh}</button>}
    </>}
  </section>;
}

/** 就今天这张牌或抽到的这副牌继续问。会员、单次付费或看广告后可用；用完了，已有的对话还留在页面上 */
function Chat({card,draw,back}:{card?:string;draw?:number;back:string}){
  const {locale,t,href}=useI18n();
  const g=growth[locale];
  const offer=useDayApi<Offer>(offerPath("READING"),locale);
  const [busy,wait]=useState(false);
  const [error,fail]=useState("");
  const [history,save]=useState<Turn[]>([]);
  const [question,ask]=useState<string>(draw?g.whole:"");
  const [consent,agree]=useState(false);
  const o=offer.data;
  async function send(){
    if(!o || !consent || !question.trim() || busy) return;
    wait(true);fail("");
    try {
      const reply=await api<{answer:string;remaining:number}>("/growth/reading",{method:"POST",locale,
        body:{id:uuid(),card,draw,question,history:history.slice(-4),consent}});
      save([...history,{question,answer:reply.answer}]);ask("");
      if(reply.remaining>0) offer.setData({...o,left:reply.remaining});
      else offer.reload();
    } catch(e){
      if(e instanceof ApiError && e.code==="HELP") location.assign(href("/help"));
      else {fail(unlockError(unlock[locale],t.common.error,e));offer.reload();}
    } finally {wait(false);}
  }
  const talk=history.map((turn,i)=><div key={i} className="wrap-anywhere whitespace-pre-wrap text-sm leading-6">
    <p className="mb-2 rounded-2xl bg-[var(--chip-on)] p-3">{turn.question}</p>{turn.answer}</div>);
  const title=draw?g.aiSpread:g.ai;
  // 牌阵下面没有这一项也完整：没开放时不占地方
  if(draw && (!o || o.state==="CLOSED")) return null;
  if(o?.state==="LOCKED") return <>
    {history.length>0 && <section className="glass flex flex-col gap-3 rounded-3xl p-5"><h2 className="serif text-xl">{title}</h2>{talk}</section>}
    <Unlock offer={o} update={offer.setData} reload={offer.reload} back={back}/>
  </>;
  return <section className="glass flex flex-col gap-3 rounded-3xl p-5">
    <h2 className="serif text-xl">{title}</h2>
    {error && <p role="alert">{error}</p>}
    {!o ? offer.loading ? t.common.loading : <button onClick={offer.reload}>{t.common.retry}</button> :
      o.state!=="OPEN" ? <p>{g.offline}</p> : <>
      <p className="text-sm text-accent">{g.left} {o.left}</p>
      <p className="text-xs text-muted">{g.caution}</p>
      {talk}
      <label className="flex min-h-11 items-center gap-2.5 text-sm"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/><span>{draw?g.consentSpread:g.consent}</span></label>
      <textarea className="field" maxLength={300} disabled={busy} value={question} onChange={e=>ask(e.target.value)} placeholder={g.ask} />
      <button className="btn-primary" disabled={busy||!question.trim()||!consent} onClick={send}>{busy?t.common.loading:g.send}</button>
      <button disabled={busy} onClick={()=>{save([]);ask("");agree(false);}}>{g.clear}</button>
    </>}
  </section>;
}
