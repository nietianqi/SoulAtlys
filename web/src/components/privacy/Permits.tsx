"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { permits } from "@/i18n/permits";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, useApi } from "@/lib/hooks";
import { errorText } from "@/lib/talk";

export type Share = { bookingCode: string; startsAt: string; text: string; version: number };
type Given = {
  study: { attemptId: number; title: string; takenAt: string }[];
  pairs: { id: number; theirName: string }[];
};

/** 我的授权：所有同意过的都列在一起，直接撤回，不用再去找当初同意的那一页 */
export function Permits({ shares, when, onChanged }: { shares: Share[]; when: (iso: string) => string; onChanged: () => void }) {
  const { t, href, locale } = useI18n();
  const c = permits[locale];
  const given = useApi<Given>("/privacy/permits", locale);
  const [busy, wait] = useState(false);
  const [said, say] = useState<{ text: string; bad: boolean } | null>(null);
  const revoke = async (call: () => Promise<unknown>) => {
    wait(true);
    say(null);
    try {
      await call();
      say({ text: c.revoked, bad: false });
    } catch (e) {
      say({ text: errorText(t, e), bad: true });
    } finally {
      // 没有成功也重新取一次，可能在别的地方已经改过
      given.reload();
      onChanged();
      wait(false);
    }
  };
  const back = (label: string, call: () => Promise<unknown>) => (
    <button type="button" disabled={busy} aria-label={`${c.revoke} · ${label}`} onClick={() => revoke(call)} className="min-h-11 shrink-0 px-2 text-[14px] font-semibold text-tab disabled:opacity-50">
      {c.revoke}
    </button>
  );
  const none = given.data && !given.data.study.length && !given.data.pairs.length && !shares.length;
  return (
    <section aria-labelledby="pv-permits" className="flex flex-col gap-2">
      <h2 id="pv-permits" className="serif px-1 text-[18px] font-semibold">{c.title}</h2>
      {given.error && <p role="alert" className="px-1 text-[13px] text-danger">{errorText(t, given.error)}</p>}
      {none ? <p className="glass rounded-[20px] px-4 py-3 text-[13px] leading-6 text-muted">{c.empty}</p>
        : <p className="px-1 text-[13px] leading-6 text-muted">{c.lead}</p>}
      <p role="status" className={`px-1 text-[13px] leading-6 empty:hidden ${said?.bad ? "text-danger" : "text-tab"}`}>{said?.text}</p>
      <ul className="flex flex-col gap-2">
        {given.data?.study.map((a) => {
          const name = fmt(c.study, { title: a.title, date: formatDate(a.takenAt, locale) });
          return <Item key={`s${a.attemptId}`} title={name} hint={c.studyHint}>{back(name, () => api(`/quiz-attempts/${a.attemptId}/study`, { method: "PUT", body: { agree: false }, locale }))}</Item>;
        })}
        {given.data?.pairs.map((p) => {
          const name = fmt(c.pair, { name: p.theirName });
          return <Item key={`p${p.id}`} title={name} hint={c.pairHint}>
            <Link href={href(`/pair/${p.id}`)} aria-label={`${c.open} · ${name}`} className="flex min-h-11 items-center px-2 text-[14px] text-muted">{c.open}</Link>
            {back(name, () => api(`/pairs/${p.id}/consent`, { method: "PUT", body: { agree: false }, locale }))}
          </Item>;
        })}
        {shares.map((s) => {
          const name = fmt(c.share, { time: when(s.startsAt) });
          return <Item key={`b${s.bookingCode}`} title={name} text={s.text} hint={c.shareHint}>
            <Link href={href(`/talk/bookings/${s.bookingCode}`)} aria-label={`${c.open} · ${name}`} className="flex min-h-11 items-center px-2 text-[14px] text-muted">{c.open}</Link>
            {back(name, () => api(`/bookings/${s.bookingCode}/share?version=${s.version}`, { method: "DELETE" }))}
          </Item>;
        })}
      </ul>
    </section>
  );
}

function Item({ title, text, hint, children }: { title: string; text?: string; hint: string; children: ReactNode }) {
  return (
    <li className="glass flex flex-col gap-1 rounded-[20px] px-4 pb-1 pt-3">
      <b className="text-[15px] leading-6 [overflow-wrap:anywhere]">{title}</b>
      {text && <span className="text-[14px] leading-6 [overflow-wrap:anywhere]">{text}</span>}
      <span className="text-[13px] leading-5 text-muted">{hint}</span>
      <span className="-mr-2 flex justify-end">{children}</span>
    </li>
  );
}
