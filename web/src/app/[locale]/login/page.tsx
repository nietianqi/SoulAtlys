"use client";

import { locales, localeNames, isLocale } from "@/i18n/config";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PasswordForm, PasswordInput } from "@/components/account/PasswordForm";
import { TopBar } from "@/components/shell/TopBar";
import { authCopy } from "@/i18n/auth";
import { passwordCopy } from "@/i18n/password";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { switchLocale, usualLocale } from "@/lib/usualLocale";
import type { User } from "@/lib/types";
import { countJoin } from "@/lib/visits";

type Session = {token:string; user:User; offerPassword:boolean; created:boolean};
type Provider = "google" | "apple";
type Options = {google:boolean; apple:boolean; demo:boolean; mail:boolean; origin:string};
type Challenge = {proof:string; state:string};
type Result = {session:Session|null; linkEmail:string|null};

export default function LoginPage(){
  const visit=usePrivateVisit();
  return <LoginForm key={visit}/>;
}

function LoginForm(){
  const {locale,href,t}=useI18n();
  const copy=authCopy[locale];
  const words=passwordCopy[locale];
  const router=useRouter();
  const {signIn,user}=useSession();
  const options=useApi<Options>("/auth/social",locale);
  const opts=options.data;
  const mailOff=opts?.mail===false&&!opts.demo;
  const [email,setEmail]=useState("");
  const [code,setCode]=useState("");
  const [terms,agree]=useState(false);
  const [busy,wait]=useState(false);
  const [sent,setSent]=useState(false);
  const [link,setLink]=useState<Challenge|null>(null);
  const [devCode,showCode]=useState("");
  const [message,setMessage]=useState({text:"",bad:false});
  const notify=useCallback((text:string)=>setMessage({text,bad:false}),[]);
  const fail=useCallback((text:string)=>setMessage({text,bad:true}),[]);
  // 点了要先同意条款的按钮却没勾选：把勾选框标出来，并把光标移过去
  const consent=useRef<HTMLInputElement>(null);
  const [missing,setMissing]=useState(false);
  // 发验证码时已经勾选了，下一步就不再显示
  const [agreedEarly,setAgreedEarly]=useState(false);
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
      if(result!=="finish" || !ticket){fail(copy.failed);return;}
      wait(true);
      try{
        const data=await api<Result>("/auth/social/finish",{method:"POST",body:ticket,locale});
        if(!active) return;
        if(data.session) await complete(data.session);
        else if(data.linkEmail){setEmail(data.linkEmail);setLink(ticket);agree(true);}
        else fail(copy.failed);
      }catch{if(active) fail(copy.failed);}
      finally{if(active) wait(false);}
    },0);
    return ()=>{active=false;clearTimeout(timer);};
  },[complete,copy.failed,fail,locale]);

  useEffect(()=>{
    if(seconds<=0) return;
    const timer=setTimeout(()=>tick(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);

  function reset(){
    setSent(false);setCode("");showCode("");notify("");setMissing(false);setLink(null);tick(0);
  }

  function askConsent(text:string){
    fail(text);setMissing(true);setAgreedEarly(false);
    setTimeout(()=>consent.current?.focus(),0);
  }

  async function social(provider:Provider){
    if(!terms){askConsent(copy.terms);return;}
    if(location.origin!==options.data?.origin){fail(copy.domain);return;}
    wait(true);notify("");
    try{
      const {url,proof,state}=await api<Challenge & {url:string}>(`/auth/social/${provider}/start`,
        {method:"POST",body:{acceptTerms:terms,locale:usualLocale()},locale});
      if(new URL(url).origin!==(provider==="google"?"https://accounts.google.com":"https://appleid.apple.com")) throw Error();
      scratch.set("social",{proof,state});
      location.assign(url);
    }catch{fail(copy.failed);wait(false);}
  }

  async function send(){
    if(busy||seconds>0||mailOff) return;
    wait(true);notify("");
    try{
      const data=await api<{devCode?:string}>("/auth/email/start",{method:"POST",body:{email:email.trim()},locale});
      if(sent&&!data.devCode) notify(t.login.codeSent);
      if(!sent) setAgreedEarly(terms);
      setSent(true);setCode("");showCode(data.devCode??"");tick(60);
    }catch(e){
      const reason=e instanceof ApiError?e.code:"";
      fail(reason==="TOO_MANY_CODES"?copy.limit:reason==="EMAIL_INVALID"?t.login.invalidEmail:copy.unavailable);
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
      if(reason==="TERMS_REQUIRED") askConsent(t.login.termsRequired);
      else fail(reason==="CODE_INVALID"?t.login.invalidCode:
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
      fail(reason==="PASSWORD_WRONG"?words.wrong:reason==="PASSWORD_LOCKED"?words.locked:
        reason==="EMAIL_INVALID"?t.login.invalidEmail:t.common.error);
      wait(false);
    }
  }

  function switchMode(next:boolean){
    setByPassword(next);setPassword("");notify("");setMissing(false);
  }

  if(offer) return <main className="min-h-dvh pb-10">
    <TopBar title={words.offerTitle} onBack={leave}/>
    <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-2">
      <p className="px-1 text-[15px] leading-7 text-muted">{words.offerLead}</p>
      <div className="glass-strong rounded-[28px] p-5"><PasswordForm email={offer} verified onSaved={leave}/></div>
      <button type="button" onClick={leave} className="min-h-11 text-[15px] text-muted">{words.later}</button>
    </div>
  </main>;

  const first=!sent&&!link&&!byPassword;
  const providers=(["google","apple"] as const).filter(p=>opts?.[p]);
  return <main className="min-h-dvh pb-10">
    <TopBar title={sent?(link?copy.confirm:t.login.code):byPassword?words.usePassword:copy.title}
      onBack={busy?()=>{}:sent?reset:byPassword?()=>switchMode(false):undefined}/>
    <form className="mx-auto flex max-w-md flex-col gap-5 px-4" onSubmit={e=>{e.preventDefault();if(byPassword) void enterPassword();else if(sent) void verify();else void send();}}>
      <div className="px-1 text-center">
        {first && <div className="serif text-[26px] leading-9 tracking-wide text-tab">✧ SoulAtlys</div>}
        {!sent && <p className="mt-1 text-[14px] leading-6 text-muted [&:lang(ko)]:break-keep">{link?copy.link:byPassword?words.lead:copy.intro}</p>}
      </div>
      <div className="glass-strong flex flex-col gap-4 rounded-[28px] p-5">
        {sent ? <div className="flex flex-col items-start">
          <p className="text-[15px] leading-7 wrap-anywhere">{devCode?email:fmt(copy.sentTo,{email:email.trim()})}</p>
          <button type="button" className="min-h-11 text-[14px] text-tab" disabled={busy} onClick={reset}>{copy.change}</button>
        </div> : <label className="grid gap-2 text-[14px]">{t.login.email}
          <input type="email" autoCapitalize="none" spellCheck={false} autoComplete={byPassword?"username":"email"} inputMode="email" maxLength={254} className="field"
            readOnly={!!link||busy} value={email} onChange={e=>setEmail(e.target.value)} required/>
        </label>}
        {byPassword && <PasswordInput label={words.label} autoComplete="current-password" value={password} onChange={setPassword} disabled={busy}/>}
        {devCode && <p className="rounded-xl bg-[var(--chip-on)] p-3 text-sm">{fmt(t.login.devCode,{code:devCode})}</p>}
        {sent && <label className="grid gap-2 text-[14px]">{t.login.code}
          <input autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
            value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} className="field text-center !text-[22px] tracking-[0.4em] tabular-nums" required/>
        </label>}
        {/* 已有账号可直接用验证码登录。首次注册或第三方授权才要求同意。还不知道有没有第三方登录时先显示，免得出来以后把按钮往下推。 */}
        {!link && !byPassword && (sent ? !agreedEarly : providers.length>0||(!opts&&options.loading)) && <label className={`-mx-2 flex min-h-11 items-start gap-3 rounded-2xl px-2 py-2.5 text-[14px] leading-6 ${missing&&!terms?"bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]":""}`}>
          <input ref={consent} type="checkbox" disabled={busy} checked={terms} onChange={e=>{agree(e.target.checked);if(e.target.checked&&missing){setMissing(false);notify("");}}} aria-invalid={missing&&!terms||undefined} className="mt-0.5 size-5 shrink-0 accent-[var(--tab-active)]"/>
          <span className="[&:lang(ko)]:break-keep">{t.login.terms.split(/\{(terms|privacy)\}/).map((part,i)=>part==="terms"||part==="privacy"?
            <a key={i} href={href(part==="terms"?"/terms":"/privacy-policy")} target="_blank" rel="noopener noreferrer" className="text-tab underline underline-offset-4">
              {t.legal[part]}
            </a>:part)}
          <small className="block text-[12px] leading-5 text-muted">{copy.consentNote}</small></span>
        </label>}
        {opts?.demo && !byPassword && !sent && <p className="text-center text-xs leading-5 text-muted">{copy.demo}</p>}
        {mailOff && !byPassword && <p role="status" className="text-[14px] text-muted">{copy.unavailable}</p>}
        {message.text && <p role={message.bad?"alert":"status"} className={`text-[14px] leading-6 ${message.bad?"text-danger":"text-tab"}`}>{message.text}</p>}
        <button type="submit" className="btn-primary" disabled={busy||(!sent&&!byPassword&&mailOff)||(sent&&code.length!==6)||(byPassword&&!password)}>
          {busy?t.common.loading:byPassword?t.login.submit:sent?(link?copy.confirm:copy.verify):t.login.sendCode}
        </button>
        {sent && <button type="button" className="min-h-11 text-[14px] text-tab disabled:text-muted" disabled={busy||mailOff||seconds>0} onClick={send}>
          {t.login.resend}{seconds>0?` (${seconds}s)`:""}
        </button>}
        {link && !sent && <button type="button" className="min-h-11 text-[14px] text-tab" disabled={busy} onClick={reset}>{copy.change}</button>}
        {!sent && !link && <button type="button" disabled={busy} onClick={()=>switchMode(!byPassword)} className="min-h-11 text-[14px] text-tab">
          {byPassword?words.useCode:words.usePassword}
        </button>}
        {byPassword && <p className="text-center text-[13px] leading-5 text-muted [&:lang(ko)]:break-keep">{words.forgot}</p>}
      </div>
      {/* 还不知道有没有谷歌登录时先留出位置，出来以后下面的按钮不会跳 */}
      {first && !opts && options.loading && <div aria-hidden className="h-[96px]"/>}
      {first && providers.length>0 && <div className="flex flex-col gap-4">
        <p className="flex items-center gap-3 text-[13px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{copy.or}</p>
        {providers.map(provider=>
          <button type="button" key={provider} disabled={busy||!opts?.[provider]} onClick={()=>social(provider)}
            className={`flex min-h-13 items-center justify-center gap-3 rounded-full text-[16px] font-medium disabled:opacity-50 ${provider==="apple"?"bg-black text-white":"border border-line bg-white text-neutral-800"}`}>
            {provider==="google"&&<GoogleMark/>}{copy[provider]}
          </button>)}
      </div>}
      <div className="flex flex-wrap items-center justify-center gap-x-5 text-[14px] text-muted">
        <button type="button" disabled={busy} onClick={()=>{
          scratch.remove("returnTo");
          scratch.remove("social");
          router.replace(href("/"));
        }} className="min-h-11">{t.login.later}</button>
        {first && !email && !terms && <select aria-label={t.me.language} className="min-h-11 bg-transparent" disabled={busy}
          value={locale} onChange={e=>{
            const next=e.currentTarget.value;
            if(isLocale(next)) void switchLocale(next,!!user,`/${next}/login`);
          }}>
          {locales.map(l=><option key={l} lang={l} value={l}>{localeNames[l]}</option>)}
        </select>}
      </div>
    </form>
  </main>;
}

/** 谷歌规定登录按钮要用这个四色标志，不能换颜色 */
const GoogleMark=()=><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>;
