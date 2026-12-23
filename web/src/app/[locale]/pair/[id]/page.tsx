"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { pairCopy } from "@/i18n/pair";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import { formatDate, scratch } from "@/lib/hooks";
import { startWith, type Pair, type PairReport } from "@/lib/pair";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

export default function PairDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  return <Loaded key={id + ":" + user?.id} id={id} />;
}

function Loaded({ id }: { id: string }) {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = pairCopy[locale];
  const pair = useDayApi<Pair>(user ? `/pairs/${encodeURIComponent(id)}` : null, locale);
  const p = pair.data;
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={href("/pair")} />
      <div className="flex flex-col gap-4 px-4">
        {ready && !user && <>
          <p className="mt-10 text-center text-muted">{c.guest}</p>
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/pair/${id}`)} className="btn-primary">{t.login.submit}</Link>
        </>}
        {!p && pair.loading && <p className="mt-16 text-center text-muted">{t.common.loading}</p>}
        {pair.error && user && <button type="button" onClick={pair.reload} className="btn-ghost glass mt-10">{errorText(t, pair.error)} {t.common.retry}</button>}
        {p && <Body pair={p} update={pair.setData} />}
      </div>
    </main>
  );
}

function Body({ pair: p, update }: { pair: Pair; update: (p: Pair) => void }) {
  const { t, href, locale } = useI18n();
  const c = pairCopy[locale];
  const router = useRouter();
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  const name = p.theirName ?? c.none;

  async function send(path: string, method: "PUT" | "POST", body?: unknown) {
    if (busy) return;
    wait(true);
    fail(null);
    try {
      update(await api<Pair>(`/pairs/${p.id}/${path}`, { method, body, locale }));
    } catch (e) {
      fail(errorText(t, e));
    } finally {
      wait(false);
    }
  }
  return <>
    {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
    {p.state === "INVITED" && p.code && <Send pair={p} code={p.code} />}
    {p.state === "EXPIRED" && <section className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <p className="text-[15px] leading-7">{c.expired}</p>
      <button type="button" disabled={busy} onClick={() => send("invite", "POST")} className="btn-primary">{c.renew}</button>
    </section>}
    {p.state === "MINE" && <section aria-labelledby="ask" className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h2 id="ask" className="serif text-[20px] font-bold">{c.askMe}</h2>
      <p className="text-[15px] leading-7 [overflow-wrap:anywhere]">{fmt(c.askMeBody, { name })}</p>
      <button type="button" disabled={busy} onClick={() => send("consent", "PUT", { agree: true })} className="btn-primary">{c.agreeGo}</button>
      <p className="text-center text-[12px] leading-5 text-soft">{c.later}</p>
    </section>}
    {p.state === "THEIRS" && <section role="status" className="glass-strong flex flex-col gap-2 rounded-[24px] px-5 py-4">
      <h2 className="serif text-[20px] font-bold [overflow-wrap:anywhere]">{fmt(c.askThem, { name })}</h2>
      <p className="text-[15px] leading-7">{c.askThemBody}</p>
    </section>}
    {p.report && <Report report={p.report} name={name} />}

    {!p.report && <section aria-labelledby="own" className="glass rounded-[24px] px-5 py-4">
      <h2 id="own" className="text-[16px] font-semibold">{c.own5}</h2>
      <dl className="mt-1 divide-y divide-line">
        {p.mine.map((s) => <div key={s.key} className="flex items-center justify-between gap-3 py-2.5 text-[14px]"><dt className="text-muted">{s.name}</dt><dd className="text-right font-semibold">{s.label}</dd></div>)}
        <div className="flex items-center justify-between gap-3 py-2.5 text-[14px]"><dt className="text-muted">{c.care}</dt><dd className="text-right font-semibold">{p.care}</dd></div>
      </dl>
    </section>}
    <p className="px-1 text-[12px] leading-5 text-soft">{c.note}</p>
    <aside className="rounded-[20px] bg-[var(--chip-on)] px-4 py-3 text-[13px] leading-6">
      {c.safe} <Link href={href("/help")} className="inline-block py-1 text-tab underline">{c.safeGo}</Link>
    </aside>
    {p.agreed && <div className="flex flex-col items-center">
      <button type="button" disabled={busy} onClick={() => send("consent", "PUT", { agree: false })} className="min-h-11 text-[14px] text-tab">{c.withdraw}</button>
      <p className="text-center text-[12px] leading-5 text-soft">{c.withdrawHint}</p>
    </div>}
    <button type="button" disabled={busy} className="min-h-11 text-[14px] text-danger" onClick={async () => {
      if (!window.confirm(p.owner ? c.removeConfirm : c.leaveConfirm)) return;
      wait(true);
      try {
        await api(`/pairs/${p.id}`, { method: "DELETE" });
        router.replace(href("/pair"));
      } catch (e) {
        fail(errorText(t, e));
        wait(false);
      }
    }}>{p.owner ? c.remove : c.leave}</button>
    <p className="text-center text-xs leading-5 text-soft">{c.privacy}</p>
  </>;
}

function Send({ pair: p, code }: { pair: Pair; code: string }) {
  const { href, locale } = useI18n();
  const c = pairCopy[locale];
  const [copied, mark] = useState(false);
  const url = () => location.origin + href(`/pair/invite/${code}`);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      mark(true);
    } catch {
      // 复制被浏览器拦住时，把链接放进输入框让人自己复制
      window.prompt(c.copy, url());
    }
  }
  return (
    <section aria-labelledby="send" className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h2 id="send" className="serif text-[20px] font-bold">{c.sent}</h2>
      <p className="text-[15px] leading-7">{c.sentBody}</p>
      <button type="button" className="btn-primary" onClick={async () => {
        if (!navigator.share) return copy();
        try {
          await navigator.share({ text: c.shareText, url: url() });
        } catch (e) {
          if ((e as Error).name !== "AbortError") await copy();
        }
      }}>{c.share}</button>
      <button type="button" onClick={copy} className="btn-ghost glass">{copied ? <><Icon name="check" size={16} />{c.copied}</> : c.copy}</button>
      <p className="text-center text-[12px] text-soft">{p.expiresAt && fmt(c.until, { date: formatDate(p.expiresAt, locale) })}</p>
    </section>
  );
}

function Report({ report: r, name }: { report: PairReport; name: string }) {
  const { locale } = useI18n();
  const c = pairCopy[locale];
  const first = startWith(r);
  const sides = (mine: string, theirs: string) => (
    <dl className="grid grid-cols-2 gap-2 text-center">
      {[[c.you, mine], [name, theirs]].map(([who, what], i) => (
        <div key={i} className="min-w-0 rounded-2xl bg-[var(--chip-on)] px-2 py-2.5">
          <dt className="truncate text-[12px] text-muted">{who}</dt>
          <dd className="text-[14px] font-semibold leading-6">{what}</dd>
        </div>
      ))}
    </dl>
  );
  return <>
    <h2 className="serif px-1 text-[24px] font-bold [overflow-wrap:anywhere]">{fmt(c.result, { name })}</h2>
    <section aria-labelledby="first" className="glass-strong flex flex-col gap-1.5 rounded-[24px] px-5 py-4 ring-1 ring-[var(--tab-active)]">
      <h3 id="first" className="text-[13px] font-semibold text-tab">{c.first} · {first.name}</h3>
      <p className="text-[16px] leading-7">{first.action}</p>
    </section>
    {r.parts.map((p) => (
      <section key={p.key} aria-labelledby={p.key} className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
        <h3 id={p.key} className="flex items-center justify-between gap-2 text-[17px] font-semibold">{p.name}<span className="text-[13px] font-normal text-tab">{c.same[p.result]}</span></h3>
        {sides(p.mine, p.theirs)}
        <p className="text-[15px] leading-7">{p.text}</p>
        {p.key !== first.key && <p className="border-l-2 border-[var(--tab-active)] pl-3 text-[14px] leading-7"><b className="block text-[12px] text-tab">{c.tryIt}</b>{p.action}</p>}
      </section>
    ))}
    <section aria-labelledby="care" className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h3 id="care" className="text-[17px] font-semibold">{r.care.name}</h3>
      {sides(r.care.mine, r.care.theirs)}
      <p className="text-[15px] leading-7">{r.care.text}</p>
      {[[c.give, r.care.give], ...(r.care.same ? [] : [[c.take, r.care.take]])].map(([title, text]) => (
        <p key={title} className="border-l-2 border-[var(--tab-active)] pl-3 text-[14px] leading-7 [overflow-wrap:anywhere]"><b className="block text-[12px] text-tab">{fmt(title, { name })}</b>{text}</p>
      ))}
    </section>
  </>;
}
