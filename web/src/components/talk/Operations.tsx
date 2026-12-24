"use client";
import {useState, type FormEvent, type ReactNode} from "react";
import {Notice} from "@/components/ui";
import {fmt,useI18n} from "@/i18n/provider";
import {operations} from "@/i18n/operations";
import {caring} from "@/i18n/caring";
import {payment} from "@/i18n/payment";
import {unlock} from "@/i18n/unlock";
import {api} from "@/lib/api";
import {useApi} from "@/lib/hooks";
import {DIRECTIONS, SESSION_LANGS, type Kind, type Mode} from "@/lib/talk";
import type {Item} from "@/lib/unlock";

const panel="glass flex min-w-0 flex-col gap-3 rounded-[22px] p-4 text-sm leading-6 [overflow-wrap:anywhere]";
const field="field min-w-0 w-full";
const btn="btn-ghost glass-strong !min-h-11 !px-3 !text-sm";
function useLabels(){
  const {locale,t}=useI18n();
  return {locale,t,c:operations[locale]};
}
function Section({title,count,filled=count>0,children}:{title:string;count:number;filled?:boolean;children:ReactNode}){
  const {c}=useLabels();
  return <details className={panel}>
    <summary className="cursor-pointer py-1 text-base font-semibold">{title} · {count}</summary>
    <div className="mt-3 grid min-w-0 gap-3">{filled?children:c.empty}</div>
  </details>;
}
function Input({label,name,type="text",value,limit=200,optional=false}:{label:string;name:string;type?:string;value?:string;limit?:number;optional?:boolean}){
  return <label className="block min-w-0 text-muted">{label}
    {type==="textarea"?<textarea required rows={3} name={name} maxLength={limit} defaultValue={value} className={field}/>:
      <input required={!optional} name={name} type={type} min={type==="number"?1:undefined} maxLength={limit} defaultValue={value} className={field}/>}
  </label>;
}
function useSubmit(refresh:()=>void){
  const {c,locale}=useLabels();
  const [busy,wait]=useState(false);
  const [result,show]=useState<"done"|"error"|null>(null);
  async function send(path:string,body:unknown,confirm?:string,method:"POST"|"DELETE"="POST") {
    if(busy || (confirm && !window.confirm(c.confirm+" · "+confirm))) return;
    wait(true); show(null);
    try {await api(path,{method,body,locale});show("done");refresh();}
    catch {show("error");}
    finally {wait(false);}
  }
  const status=result && <div role="status"><Notice tone={result==="error"?"danger":"accent"}>{c[result]}</Notice></div>;
  return {send,busy,status};
}
type Reason="PROFILE"|"CREDENTIALS"|"TRAINING";
type Application={id:number;kind:Kind;name:string;intro:string;limits:string;introLang:string;languages:string;modes:string;directions:string;issuer?:string;qualification?:string;status:string;reason?:Reason;revision:number};
const labels=(csv:string,dict:Record<string,string>)=>csv.split(",").map(x=>dict[x]).join(" · ");

export function Apply(){
  const {c,t,locale}=useLabels();
  const mine=useApi<Application|null>("/work/application",locale);
  if(mine.error) return <button className={btn} onClick={mine.reload}>{t.common.retry}</button>;
  if(mine.loading)return <p>{t.common.loading}</p>;
  if(mine.data?.status==="PENDING")return <div className="grid gap-3"><Notice>{c.pending}</Notice><Withdraw refresh={mine.reload}/></div>;
  if(mine.data?.status==="APPROVED")return <button className={btn} onClick={()=>window.location.reload()}>{t.work.title}</button>;
  return <ApplicationForm a={mine.data} refresh={mine.reload}/>;
}
function Withdraw({refresh}:{refresh:()=>void}){
  const {c}=useLabels();
  const {send,busy,status}=useSubmit(refresh);
  return <>{status}<button type="button" disabled={busy} className="min-h-11 justify-self-center text-sm text-danger"
    onClick={()=>void send("/work/application",undefined,c.withdraw,"DELETE")}>{c.withdraw}</button></>;
}
function ApplicationForm({a,refresh}:{a:Application|null;refresh:()=>void}){
  const {c,t,locale}=useLabels();
  const {send,busy,status}=useSubmit(refresh);
  const [kind,choose]=useState<Kind>(a?.kind??"LISTENER");
  const modes:Mode[]=kind==="LISTENER"?["TEXT","VOICE"]:["VIDEO"];
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    void send("/work/application",{...Object.fromEntries(f),kind,languages:f.getAll("languages"),modes:f.getAll("modes"),
      directions:f.getAll("directions"),revision:a?.revision??0});
  }
  function choices(title:string,name:string,items:string[],dict:Record<string,string>,selected:string){
    return <fieldset><legend className="text-muted">{title}</legend>
      <div className="flex flex-wrap gap-x-4">{items.map(x=><label key={x} className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name={name} value={x} defaultChecked={selected.split(",").includes(x)}/>{dict[x]}
      </label>)}</div></fieldset>;
  }
  return <form className={panel} onSubmit={submit}>
    <h2 className="serif text-xl font-semibold">{c.apply}</h2>
    {a?.reason&&<Notice>{c.reject} · {c[a.reason]}</Notice>}
    <p className="text-muted">{c.notice}</p>
    <div className="grid grid-cols-2 gap-2">{(["LISTENER","COUNSELOR"] as const).map(k=>
      <button key={k} type="button" className={btn+" aria-pressed:ring-2 aria-pressed:ring-tab"} aria-pressed={kind===k}
        onClick={()=>choose(k)}>{k==="LISTENER"?t.talk.listen:t.talk.counsel}</button>)}</div>
    <Input name="name" label={c.name} value={a?.name} limit={60}/>
    {choices(t.provider.languages,"languages",SESSION_LANGS,t.langs,a?.languages??locale)}
    {choices(t.provider.modes,"modes",modes,t.modes,a?.kind===kind?a.modes:modes[0])}
    {choices(c.directions,"directions",DIRECTIONS,t.directions,a?.directions??"")}
    <label>{c.language}<select className={field} defaultValue={a?.introLang??locale} name="introLang">
      {SESSION_LANGS.map(x=><option value={x} key={x}>{t.langs[x]}</option>)}</select></label>
    <Input name="intro" label={c.bio} type="textarea" value={a?.intro} limit={2000}/>
    <Input name="limits" label={c.limits} type="textarea" value={a?.limits} limit={1000}/>
    {kind==="COUNSELOR"&&<>
      <Input name="qualification" label={c.cert} value={a?.qualification} limit={100}/>
      <Input name="issuer" label={c.issuer} value={a?.issuer} limit={120}/>
    </>}
    {status}<button disabled={busy} className="btn-primary">{c.save}</button>
    {a&&<Withdraw refresh={refresh}/>}
  </form>;
}

type Term={id:number;kind:Kind;name:string;due:string|null};
/** 三件事分开看：资质有效、可以在社区答疑、现在能接预约 */
type Certified={id:number;name:string;qualified:boolean;community:boolean;bookable:boolean};
export function ReviewProviders(){
  const {c,t,locale}=useLabels();
  const queue=useApi<Application[]>("/ops/applications",locale);
  const due=useApi<Term[]>("/ops/supervision",locale);
  const certified=useApi<Certified[]>("/ops/certified",locale);
  const k=caring[locale].ops;
  const refresh=()=>{queue.reload();due.reload();certified.reload()};
  const {send,busy,status}=useSubmit(refresh);
  function review(e:FormEvent<HTMLFormElement>,a:Application,approve:boolean){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    void send("/ops/applications/"+a.id,{...fields,expiresOn:fields.expiresOn||null,certifiedReply:fields.certifiedReply==="on",revision:a.revision,approve},a.name+" · "+(approve?c.approve:c.reject));
  }
  return <div className="grid gap-3">
    {status}
    {(queue.error||due.error||certified.error)&&<button className={btn} onClick={refresh}>{t.common.retry}</button>}
    <Section title={c.queue} count={queue.data?.length??0}>
      {queue.data?.map(a=><article key={a.id} className={panel}>
        <b>#{a.id} · {a.name} · {a.kind==="LISTENER"?t.talk.listen:t.talk.counsel}</b>
        <p>{labels(a.languages,t.langs)} · {labels(a.modes,t.modes)}<br/>{labels(a.directions,t.directions)}</p>
        <p>{c.bio} · {a.intro}</p><p>{c.limits} · {a.limits}</p>
        {a.qualification&&<p>{a.qualification} · {a.issuer}</p>}
        <form className="grid gap-2" onSubmit={e=>review(e,a,true)}>
          {a.kind==="LISTENER"?<>
            <Input label={c.training} type="date" name="trainingOn"/><Input label={c.due} type="date" name="supervisionDue"/>
          </>:<>
            <Input label={c.verified} type="date" name="verifiedOn"/><Input label={c.expiry} type="date" name="expiresOn" optional/>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="certifiedReply"/>{k.allow}</label>
          </>}
          <button className="btn-primary" disabled={busy}>{c.approve}</button>
        </form>
        <form className="grid gap-2" onSubmit={e=>review(e,a,false)}>
          <select className={field} name="reason" aria-label={c.reject}>
            {(["PROFILE","TRAINING","CREDENTIALS"] as const).map(x=><option key={x} value={x}>{c[x]}</option>)}
          </select><button className={btn} disabled={busy}>{c.reject}</button>
        </form>
      </article>)}
    </Section>
    <Section title={c.supervise} count={due.data?.length??0}>
      {due.data?.map(p=><form key={p.id+"-"+p.due} className={panel} onSubmit={e=>{
        e.preventDefault();
        const date=new FormData(e.currentTarget).get("due");
        void send("/ops/supervision/"+p.id,{previous:p.due,due:date},p.name+" · "+date);
      }}>
        <b>{p.name} · {p.kind==="LISTENER"?t.talk.listen:t.talk.counsel} · {p.due}</b><Input name="due" label={p.kind==="LISTENER"?c.due:c.renewal} type="date"/>
        <button className={btn} disabled={busy}>{c.save}</button>
      </form>)}
    </Section>
    <Section title={k.certified} count={certified.data?.length??0}>
      <p className="text-muted">{k.certifiedHint}</p>
      {certified.data?.map(p=><div key={p.id} className={panel}>
        <b>{p.name}</b>
        <p className="text-muted">{p.qualified?k.qualified:k.expired} · {p.bookable?k.bookable:k.notBookable}</p>
        <button className={btn} disabled={busy} onClick={()=>void send("/ops/certified/"+p.id,{on:!p.community},p.name+" · "+(p.community?k.off:k.on))}>{p.community?k.off:k.on}</button>
      </div>)}
    </Section>
  </div>;
}

type Line={code:string;providerId:number;name:string;period:string;settlement:string;amount:number;orderNo:string;orderStatus:string;channel:string;
  disputed:boolean;escalated:boolean;refundNo:string|null;refundAmount:number|null;refundStatus:string|null;generation:number|null};
type Payout={id:number;providerId:number;name:string;period:string;sessions:number;amount:number;note:string;paidOn:string;cancelled:boolean;cancelNote:string|null};
type Entry={code:string;action:string;referenceNo:string;note:string;actorId:number};
type Desk={lines:Line[];payouts:Payout[];log:Entry[]};
const base="/ops/finance";
export function Finance(){
  const {c,t,locale}=useLabels();
  const desk=useApi<Desk>(base,locale);
  const {send,busy,status}=useSubmit(desk.reload);
  const yen=(amount:number)=>"¥"+amount.toLocaleString(locale);
  const {lines,payouts,log}=desk.data??{lines:[],payouts:[],log:[]};
  const issues=lines.filter(l=>l.disputed||l.escalated||l.refundNo||l.settlement==="FROZEN"||l.settlement==="REFUNDING");
  const blocked=new Set(issues.map(l=>l.code));
  const groups=new Map<string,Line[]>();
  for (const l of lines) {
    if (blocked.has(l.code)||l.amount<=0||l.settlement!=="READY")continue;
    const key=[l.providerId,l.period,l.channel].join("-");
    groups.set(key,[...groups.get(key)??[],l]);
  }
  const info=(l:Line)=>l.name+" #"+l.providerId+" · "+l.period+" · "+(l.channel==="MOCK"?c.test:l.channel==="STRIPE_T"?"Stripe · "+c.test:l.channel);
  const locked=busy||desk.loading||!!desk.error;
  return <div className="grid min-w-0 gap-3">
    <div className="flex items-center justify-between"><h2 className="serif text-xl font-semibold">{c.finance}</h2>
      <button type="button" className={btn} disabled={busy} onClick={desk.reload}>↻ {c.refresh}</button></div>
    <Notice>{c.noticeMoney}</Notice>
    {status}
    {desk.error&&<Notice tone="danger">{c.error}</Notice>}
    {desk.loading&&<p>{t.common.loading}</p>}
    <Section title={c.issues} count={issues.length}>
      {issues.map(l=>{
        const pending=l.refundStatus==="PENDING";
        const actions=l.disputed ? ["DISPUTE_WON"] as const : l.refundStatus==="FAILED" ? ["RETRY","OFFLINE"] as const :
          pending ? [] : l.orderStatus==="CONFIRMING" ? (l.escalated ? ["RECHECK"] as const : []) : l.escalated ? ["RESOLVED"] as const : l.settlement==="FROZEN" && l.orderNo ? ["RELEASE"] as const : [];
        return <form className={panel} key={[l.code,l.orderNo,l.refundNo,l.generation,l.refundStatus].join("-")} onSubmit={e=>{
          e.preventDefault();
          const f=new FormData(e.currentTarget);
          const action=f.get("action") as "RECHECK"|"RETRY"|"OFFLINE"|"RELEASE"|"RESOLVED"|"DISPUTE_WON";
          void send(base+"/bookings/"+l.code+(action==="RECHECK"?"/recheck":""),{action,orderNo:l.orderNo,refundNo:l.refundNo,generation:l.generation,note:f.get("note")},
            c[action]+" · "+l.code+" · "+yen(l.refundAmount??l.amount));
        }}>
          <b>{info(l)}</b><span>{l.code} · {l.orderNo} · {l.orderStatus}</span>
          <span className="text-danger">{l.disputed?c.dispute:pending?payment[locale].refund:l.escalated?c.review:c.frozen} · {yen(l.refundAmount??l.amount)}</span>
          {l.refundNo&&<span>{l.refundNo} · {l.refundStatus}</span>}
          {!!actions.length&&<>
            <select name="action" aria-label={c.issues} className={field} required defaultValue="">
              <option disabled value="">—</option>{actions.map(x=><option key={x} value={x}>{c[x]}</option>)}
            </select>
            <Input name="note" label={c.note}/><button disabled={locked} className={btn}>{c.confirm}</button>
          </>}
        </form>;
      })}
    </Section>
    <Section title={c.settle} count={groups.size}>
      {Array.from(groups,([key,list])=>{
        const total=list.reduce((n,l)=>n+l.amount,0);
        const first=list[0];
        return <form key={key+list.map(x=>x.code).join()} className={panel} onSubmit={e=>{
          e.preventDefault();
          const f=new FormData(e.currentTarget);
          void send(base+"/payouts",{providerId:first.providerId,period:first.period,codes:list.map(l=>l.code),
            amount:Number(f.get("amount")),paidOn:f.get("paidOn"),note:f.get("note")},info(first)+" · "+yen(total));
        }}>
          <b>{info(first)}</b>
          {list.map(x=><div key={x.code} className="flex justify-between"><span>{x.code}</span><span>{yen(x.amount)}</span></div>)}
          <strong className="text-right text-xl tabular-nums">{yen(total)}</strong>
          <Input name="paidOn" type="date" label={c.date}/><Input name="amount" type="number" label={c.amount}/>
          <Input name="note" label={c.note}/><button disabled={locked} className="btn-primary">{c.record}</button>
        </form>;
      })}
    </Section>
    <Unlocks/>
    <Section title={c.history} count={payouts.length}>
      {payouts.map(p=><form key={p.id} className={panel} onSubmit={e=>{
        e.preventDefault();
        void send(base+"/payouts/"+p.id+"/void",{note:new FormData(e.currentTarget).get("note")},c.void+" #"+p.id+" · "+yen(p.amount));
      }}>
        <b>#{p.id} · {p.name} · {p.period} · {yen(p.amount)}</b>
        <p>{p.paidOn} · {p.note}</p>
        {p.cancelled?<p>{c.voided} · {p.cancelNote}</p>:<>
          <Input label={c.note} name="note"/><button className={btn} disabled={locked}>{c.void}</button>
        </>}
      </form>)}
    </Section>
    <Section title={c.log} count={log.length}>
      {log.map((e,i)=><p className={panel} key={i}>{e.code} · {e.action} · #{e.actorId}<br/>{e.referenceNo} · {e.note}</p>)}
    </Section>
  </div>;
}

type UnlockDesk={
  totals:{period:string;item:Item;channel:string;orders:number;paid:number;refunded:number}[];
  views:{period:string;item:Item;provider:string;started:number;done:number}[];
  issues:{orderNo:string;item:Item;amount:number;paidAmount:number;status:string;channel:string;issue:"MISMATCH"|"DISPUTE"|"REFUND"|null;refund:"PENDING"|"DONE"|"FAILED"|null;createdAt:string}[];
};
type Action="REFUND"|"RETRY"|"OFFLINE"|"RESOLVED";
/** 单次付费和看广告：两个月的合计、要处理的单子，以及投诉时按单号退款 */
function Unlocks(){
  const {c,t,locale}=useLabels();
  const desk=useApi<UnlockDesk>(base+"/unlocks",locale);
  const {send,busy,status}=useSubmit(desk.reload);
  const yen=(amount:number)=>"¥"+amount.toLocaleString(locale);
  const name=(item:Item)=>unlock[locale].name[item];
  const via=(channel:string)=>channel==="MOCK"?c.test:channel==="STRIPE_T"?"Stripe · "+c.test:channel;
  const {totals,views,issues}=desk.data??{totals:[],views:[],issues:[]};
  const locked=busy||desk.loading||!!desk.error;
  const decide=(no:string,action:Action,note:FormDataEntryValue|null,amount?:number)=>
    void send(base+"/unlocks/"+encodeURIComponent(no),{action,note},c[action]+" · "+no+(amount===undefined?"":" · "+yen(amount)));
  return <>
    {status}
    {desk.error&&<button type="button" className={btn} onClick={desk.reload}>{t.common.retry}</button>}
    <Section title={c.unlocks} count={issues.length} filled={totals.length+views.length+issues.length>0}>
      {issues.map(o=>{
        const actions:Action[]=o.refund==="PENDING"?[]:o.refund==="FAILED"?["RETRY","OFFLINE"]:o.issue==="MISMATCH"&&!o.refund?["REFUND"]:o.issue?["RESOLVED"]:[];
        return <form className={panel} key={[o.orderNo,o.issue,o.refund].join("-")} onSubmit={e=>{
          e.preventDefault();
          const f=new FormData(e.currentTarget);
          decide(o.orderNo,f.get("action") as Action,f.get("note"),o.paidAmount);
        }}>
          <b>{name(o.item)} · {o.orderNo} · {via(o.channel)}</b>
          <span className="text-danger">{o.refund==="PENDING"?payment[locale].refund:o.refund==="FAILED"?c.refundFailed:o.issue==="DISPUTE"?c.dispute:o.issue==="MISMATCH"?c.MISMATCH:c.review}</span>
          <span>{yen(o.amount)} · {c.paid} {yen(o.paidAmount)}</span>
          {!!actions.length&&<>
            <select name="action" aria-label={c.issues} className={field} required defaultValue="">
              <option disabled value="">—</option>{actions.map(x=><option key={x} value={x}>{c[x]}</option>)}
            </select>
            <Input name="note" label={c.note}/><button disabled={locked} className={btn}>{c.confirm}</button>
          </>}
        </form>;
      })}
      <div className={panel}>
        <b>{c.totals}</b>
        {totals.map(x=><div key={[x.period,x.item,x.channel].join("-")} className="flex justify-between gap-3">
          <span>{x.period} · {name(x.item)} · {via(x.channel)}<br/>{fmt(c.orders,{n:x.orders})}</span>
          <span className="text-right tabular-nums">{yen(x.paid)}{x.refunded>0&&<><br/>{c.returned} {yen(x.refunded)}</>}</span>
        </div>)}
        {views.map(x=><p key={[x.period,x.item,x.provider].join("-")}>{x.period} · {name(x.item)} · {x.provider==="ADSENSE"?"Google AdSense":x.provider==="GOOGLE"?"Google Ad Manager":"SoulAtlys"}<br/>{fmt(c.ads,{a:x.started,b:x.done})}</p>)}
      </div>
      <form className={panel} onSubmit={e=>{
        e.preventDefault();
        const f=new FormData(e.currentTarget);
        decide(String(f.get("orderNo")).trim(),"REFUND",f.get("note"));
      }}>
        <b>{c.refundAny}</b>
        <Input name="orderNo" label={c.orderNo} limit={32}/><Input name="note" label={c.note}/>
        <button disabled={locked} className={btn}>{c.REFUND}</button>
      </form>
    </Section>
  </>;
}
