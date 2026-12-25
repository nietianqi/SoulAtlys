"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PasswordForm, PasswordInput } from "@/components/account/PasswordForm";
import { TopBar } from "@/components/shell/TopBar";
import { authCopy } from "@/i18n/auth";
import { passwordCopy } from "@/i18n/password";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { usualLocale } from "@/lib/usualLocale";
import type { User } from "@/lib/types";
import { countJoin } from "@/lib/visits";

type Session = {token:string; user:User; offerPassword:boolean; created:boolean};
type Provider = "google" | "apple";
type Options = {google:boolean; apple:boolean; demo:boolean; mail:boolean; origin:string};
type Challenge = {proof:string; state:string};
type Result = {session:Session|null; linkEmail:string|null};
type Draft = {email:string; terms:boolean; sent:boolean; devCode:string};

export default function LoginPage(){
  const visit=usePrivateVisit();
  return <LoginForm key={visit}/>;
}

function LoginForm(){
  const {locale,href,t}=useI18n();
  const copy=authCopy[locale];
  const words=passwordCopy[locale];
  const router=useRouter();
  const {signIn}=useSession();
  const options=useApi<Options>("/auth/social",locale);
  const [email,setEmail]=useState("");
  const [code,setCode]=useState("");
  const [terms,agree]=useState(false);
  const [busy,wait]=useState(false);
  const [sent,setSent]=useState(false);
  const [link,setLink]=useState<Challenge|null>(null);
  const [devCode,showCode]=useState("");
  const [message,notify]=useState("");
  const [seconds,tick]=useState(0);
  const [byPassword,setByPassword]=useState(false);
  const [password,setPassword]=useState("");
  // 刚注册好：已经登录了，再问一次要不要设置密码
  const [offer,setOffer]=useState("");

  const leave=useCallback(()=>{
    const back=scratch.get<string>("returnTo");
    scratch.remove("returnTo");
    scratch.remove("social");
    router.replace(href(back && /^\/(?![\/\\])/.test(back)?back:"/me"));
  },[href,router]);

  const complete=useCallback(async(session:Session)=>{
    if(session.created) countJoin();
    await signIn(session.token,session.user);
    if(session.offerPassword) setOffer(session.user.email);
    else leave();
  },[leave,signIn]);

  useEffect(()=>{
    const result=new URLSearchParams(location.search).get("social");
    if(!result) return;
    let active=true;
    // Only the tab that started authorization has the proof. Never put a session token in the URL.
    const timer=setTimeout(async()=>{
      const ticket=scratch.get<Challenge>("social");
      scratch.remove("social");
      history.replaceState(history.state,"",location.pathname);
      if(result!=="finish" || !ticket){notify(copy.failed);return;}
      wait(true);
      try{
        const data=await api<Result>("/auth/social/finish",{method:"POST",body:ticket,locale});
        if(!active) return;
        if(data.session) await complete(data.session);
        else if(data.linkEmail){setEmail(data.linkEmail);setLink(ticket);agree(true);}
        else notify(copy.failed);
      }catch{if(active) notify(copy.failed);}
      finally{if(active) wait(false);}
    },0);
    return ()=>{active=false;clearTimeout(timer);};
  },[complete,copy.failed,locale]);

  // 离开这个页面表单会清空（usePrivateVisit）。去看条款前存一份，回来取出后就删掉
  const keepDraft=()=>scratch.set("loginDraft",{email,terms,sent,devCode} satisfies Draft);
  useEffect(()=>{
    const timer=setTimeout(()=>{
      const draft=scratch.get<Draft>("loginDraft");
      if(!draft) return;
      scratch.remove("loginDraft");
      setEmail(draft.email);agree(draft.terms);setSent(draft.sent);showCode(draft.devCode);
    },0);
    return ()=>clearTimeout(timer);
  },[]);

  useEffect(()=>{
    if(seconds<=0) return;
    const timer=setTimeout(()=>tick(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);

  function reset(){
    setSent(false);setCode("");showCode("");notify("");setLink(null);tick(0);
  }

  async function social(provider:Provider){
    if(!terms){notify(copy.terms);return;}
    if(location.origin!==options.data?.origin){notify(copy.domain);return;}
    wait(true);notify("");
    try{
      const {url,proof,state}=await api<Challenge & {url:string}>(`/auth/social/${provider}/start`,
        {method:"POST",body:{acceptTerms:terms,locale:usualLocale()},locale});
      if(new URL(url).origin!==(provider==="google"?"https://accounts.google.com":"https://appleid.apple.com")) throw Error();
      scratch.set("social",{proof,state});
      location.assign(url);
    }catch{notify(copy.failed);wait(false);}
  }

  async function send(){
    if(busy||seconds>0) return;
    wait(true);notify("");
    try{
      const data=await api<{devCode?:string}>("/auth/email/start",{method:"POST",body:{email:email.trim()},locale});
      setSent(true);setCode("");showCode(data.devCode??"");tick(60);
      if(!data.devCode) notify(t.login.codeSent);
    }catch(e){
      const reason=e instanceof ApiError?e.code:"";
      notify(reason==="TOO_MANY_CODES"?copy.limit:reason==="EMAIL_INVALID"?t.login.invalidEmail:copy.unavailable);
    }finally{wait(false);}
  }

  async function verify(){
    if(busy||code.length!==6) return;
    wait(true);notify("");
    try{
      if(link){
        const result=await api<Result>("/auth/social/finish",{method:"POST",body:{...link,code},locale});
        if(!result.session) throw Error();
        await complete(result.session);
      }else{
        const session=await api<Session>("/auth/email/verify",{method:"POST",body:{email:email.trim(),code,acceptTerms:terms,locale:usualLocale()},locale});
        await complete(session);
      }
    }catch(e){
      const reason=e instanceof ApiError?e.code:"";
      notify(reason==="TERMS_REQUIRED"?t.login.termsRequired:reason==="CODE_INVALID"?t.login.invalidCode:
        reason==="ALREADY_LINKED"?copy.conflict:link?copy.failed:t.common.error);
      wait(false);
    }
  }

  async function enterPassword(){
    if(busy||!password) return;
    wait(true);notify("");
    try{
      await complete(await api<Session>("/auth/password/login",{method:"POST",body:{email:email.trim(),password},locale}));
    }catch(e){
      const reason=e instanceof ApiError?e.code:"";
      notify(reason==="PASSWORD_WRONG"?words.wrong:reason==="PASSWORD_LOCKED"?words.locked:
        reason==="EMAIL_INVALID"?t.login.invalidEmail:t.common.error);
      wait(false);
    }
  }

  function switchMode(next:boolean){
    setByPassword(next);setPassword("");notify("");
  }

  if(offer) return <main className="min-h-dvh pb-10">
    <TopBar title={words.offerTitle} onBack={leave}/>
    <div className="mx-auto grid max-w-md gap-4 px-5">
      <p className="my-3 text-sm leading-6 text-muted">{words.offerLead}</p>
      <PasswordForm email={offer} verified onSaved={leave}/>
      <button type="button" onClick={leave} className="btn-ghost text-muted">{words.later}</button>
    </div>
  </main>;

  const opts=options.data;
  return <main className="min-h-dvh pb-10">
    <TopBar title={copy.title}/>
    <form className="mx-auto grid max-w-md gap-4 px-5" onSubmit={e=>{e.preventDefault();if(byPassword) void enterPassword();else if(sent) void verify();else void send();}}>
      <div className="my-3 text-center">
        <div className="serif text-3xl tracking-wide text-tab">✧ SoulAtlys</div>
        <p className="mt-2 text-sm text-muted">{link?copy.link:byPassword?words.lead:copy.intro}</p>
      </div>
      {!sent && !link && !byPassword && opts && (opts.google||opts.apple||opts.demo) && <>
        {(["google","apple"] as const).map(provider=>(opts[provider]||opts.demo) &&
          <button type="button" key={provider} disabled={busy||!opts[provider]} onClick={()=>social(provider)}
            className={`min-h-13 rounded-full font-medium disabled:opacity-50 ${provider==="apple"?"bg-black text-white":"bg-white text-neutral-800 shadow-sm"}`}>
            {copy[provider]}
          </button>)}
        {opts.demo && <p className="text-center text-xs leading-5 text-muted">{copy.demo}</p>}
        <div className="text-center text-sm text-muted">{copy.or}</div>
      </>}
      <label className="grid gap-2 text-sm">{t.login.email}
        <input type="email" autoComplete={byPassword?"username":"email"} inputMode="email" maxLength={254} className="field"
          readOnly={sent||!!link||busy} value={email} onChange={e=>setEmail(e.target.value)} required/>
      </label>
      {byPassword && <PasswordInput label={words.label} autoComplete="current-password" value={password} onChange={setPassword} disabled={busy}/>}
      {sent && <label className="grid gap-2 text-sm">{t.login.code}
        <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
          value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} className="field tracking-[0.4em]" required/>
      </label>}
      {!link && !byPassword && <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
        <input type="checkbox" checked={terms} onChange={e=>agree(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--tab-active)]"/>
        <span className="[&:lang(ko)]:break-keep">{t.login.terms.split(/\{(terms|privacy)\}/).map((part,i)=>part==="terms"||part==="privacy"?
          <Link key={i} href={href(part==="terms"?"/terms":"/privacy-policy")} onNavigate={keepDraft} className="text-tab underline underline-offset-4">
            {t.legal[part]}
          </Link>:part)}</span>
      </label>}
      {devCode && <p className="rounded-xl bg-[var(--chip-on)] p-3 text-sm">{fmt(t.login.devCode,{code:devCode})}</p>}
      {message && <p role="status" className="text-sm text-tab">{message}</p>}
      <button type="submit" className="btn-primary" disabled={busy||(sent&&code.length!==6)||(byPassword&&!password)}>
        {busy?t.common.loading:byPassword?t.login.submit:sent?(link?copy.confirm:t.login.submit):t.login.sendCode}
      </button>
      {(sent||link) && <div className="flex justify-around text-sm text-tab">
        <button type="button" className="min-h-11" disabled={busy} onClick={reset}>{copy.change}</button>
        {sent && <button type="button" className="min-h-11" disabled={busy||seconds>0} onClick={send}>
          {t.login.resend}{seconds>0?` (${seconds}s)`:""}
        </button>}
      </div>}
      {byPassword && <p className="text-center text-xs leading-5 text-muted">{words.forgot}</p>}
      {!sent && !link && <button type="button" disabled={busy} onClick={()=>switchMode(!byPassword)} className="min-h-11 text-sm text-tab">
        {byPassword?words.useCode:words.usePassword}
      </button>}
      <button type="button" onClick={()=>router.replace(href("/"))} className="btn-ghost text-muted">{t.login.later}</button>
    </form>
  </main>;
}
