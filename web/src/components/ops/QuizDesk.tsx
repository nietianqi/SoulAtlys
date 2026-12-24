"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Notice, SectionTitle } from "@/components/ui";
import { locales, type Locale } from "@/i18n/config";
import { fmt, useI18n } from "@/i18n/provider";
import { reviewCopy } from "@/i18n/review";
import { api, getToken } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import type { ReviewDesk, ReviewItem } from "@/lib/review";
import { errorText } from "@/lib/talk";

/** 让服务端丢掉存着的测评内容，介绍页和站点地图马上跟着变 */
const refreshPages = () => fetch("/refresh/quizzes", { method: "POST", headers: { Authorization: `Bearer ${getToken()}` } }).then((r) => r.ok, () => false);

/** 测评复核和发布：每套测评每种语言的状态、登记复核、临时下线 */
export function QuizDesk() {
  const { t, locale } = useI18n();
  const c = reviewCopy[locale];
  const desk = useApi<ReviewDesk>("/ops/quizzes", locale);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (path: string, method: "POST" | "PUT", body: unknown) => {
    setBusy(true);
    setMessage(null);
    try {
      desk.setData(await api<ReviewDesk>(`/ops/quizzes/${path}`, { method, body, locale }));
      setMessage({ text: (await refreshPages()) ? c.saved : c.savedLate, bad: false });
      return true;
    } catch (e) {
      setMessage({ text: errorText(t, e), bad: true });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.title}</SectionTitle>
      <Notice>{c.hint}</Notice>
      {desk.data && !desk.data.required && <Notice tone="accent">{c.preview}</Notice>}
      {desk.error && <Notice tone="danger">{errorText(t, desk.error)}</Notice>}
      <div role="status">{message && <Notice tone={message.bad ? "danger" : "accent"}>{message.text}</Notice>}</div>
      {desk.data?.items.map((item) => <Item key={item.slug} item={item} busy={busy} send={send} />)}
    </section>
  );
}

function Item({ item, busy, send }: { item: ReviewItem; busy: boolean; send: (path: string, method: "POST" | "PUT", body: unknown) => Promise<boolean> }) {
  const { t, href, locale } = useI18n();
  const c = reviewCopy[locale];
  const title = item.title ?? c.pairTitle;
  const [conclusion, conclude] = useState<"APPROVED" | "CHANGES">("APPROVED");
  const register = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await send(`${item.slug}/reviews`, "POST", {
      version: item.version, langs: f.getAll("langs"), name: f.get("name"), qualification: f.get("qualification"),
      reviewedOn: f.get("reviewedOn"), conclusion, note: f.get("note"), consent: f.get("consent") === "on",
    });
    if (ok) {
      form.reset();
      conclude("APPROVED");
    }
  };
  const pause = () => {
    if (item.paused || window.confirm(c.pauseAsk)) void send(`${item.slug}/paused`, "PUT", { paused: !item.paused });
  };
  return (
    <details className="glass rounded-[18px]" data-quiz={item.slug}>
      <summary className="flex cursor-pointer flex-col gap-1.5 px-4 py-3">
        <span className="flex items-baseline justify-between gap-3"><b>{title}</b>
          <span className="shrink-0 text-[12px] text-muted">{item.version} · {fmt(c.questions, { n: item.questionCount })}</span></span>
        {item.paused && <span className="text-[13px] font-semibold text-danger">{c.paused}</span>}
        <span className="flex flex-col gap-0.5 text-[13px] leading-6 text-muted">
          {item.langs.map((l) => (
            <span key={l.lang}>{t.langs[l.lang]} · {c.states[l.state]} · <span className={l.live ? "text-tab" : "text-danger"}>{l.live ? c.live : c.closed}</span>
              {l.changed && <span className="text-danger"> · {c.changed}</span>}</span>
          ))}
        </span>
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <div className="flex flex-wrap gap-2">
          <Link href={href(`/ops/quiz/${item.slug}`)} className="btn-ghost glass grow !text-[14px]">{c.sheet}</Link>
          <button type="button" disabled={busy} onClick={pause} className="btn-ghost glass grow !text-[14px]">{item.paused ? c.resume : c.pause}</button>
        </div>
        {item.langs.filter((l) => l.state === "REWORDED").map((l) => (
          <form key={l.lang} className="flex flex-col gap-2 rounded-[16px] bg-[var(--chip)] p-3" aria-label={`${c.minor} · ${t.langs[l.lang]}`}
            onSubmit={(e) => { e.preventDefault(); void send(`${item.slug}/minor`, "POST", { lang: l.lang, note: new FormData(e.currentTarget).get("what") }); }}>
            <label className="flex flex-col gap-1 text-[13px] leading-6 text-muted"><b className="text-ink">{t.langs[l.lang]} · {c.minor}</b>{c.minorHint}
              <input name="what" required maxLength={200} autoComplete="off" className="field text-ink" /></label>
            <button className="btn-ghost glass !text-[14px]" disabled={busy}>{c.minorSave}</button>
          </form>
        ))}
        <form onSubmit={register} className="flex flex-col gap-3" aria-label={`${c.register} · ${title}`}>
          <h3 className="text-[15px] font-semibold">{c.register}</h3>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
            <legend className="mb-1 text-[13px] text-muted">{c.langs}</legend>
            {locales.map((l: Locale) => <label key={l} className="flex min-h-11 items-center gap-2 text-[14px]"><input type="checkbox" name="langs" value={l} className="size-5 accent-[var(--tab-active)]" />{t.langs[l]}</label>)}
          </fieldset>
          <label className="flex flex-col gap-1 text-[13px] text-muted">{c.name}<input name="name" required maxLength={40} autoComplete="off" className="field text-ink" /></label>
          <label className="flex flex-col gap-1 text-[13px] text-muted">{c.qualification}<input name="qualification" required maxLength={80} autoComplete="off" className="field text-ink" /></label>
          <label className="flex flex-col gap-1 text-[13px] text-muted">{c.date}<input name="reviewedOn" type="date" required className="field text-ink" /></label>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
            <legend className="mb-1 text-[13px] text-muted">{c.conclusion}</legend>
            {(["APPROVED", "CHANGES"] as const).map((x) => <label key={x} className="flex min-h-11 items-center gap-2 text-[14px]"><input type="radio" name={`conclusion-${item.slug}`} checked={conclusion === x} onChange={() => conclude(x)} className="size-5 accent-[var(--tab-active)]" />{c.conclusions[x]}</label>)}
          </fieldset>
          <label className="flex flex-col gap-1 text-[13px] text-muted">{c.note}
            <textarea name="note" rows={3} maxLength={500} required={conclusion === "CHANGES"} className="field text-ink" /><span className="text-[12px]">{c.noteHint}</span></label>
          {conclusion === "APPROVED" && <label className="flex min-h-11 items-start gap-2 text-[14px] leading-6"><input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0 accent-[var(--tab-active)]" />{c.consent}</label>}
          <button className="btn-primary" disabled={busy}>{c.save}</button>
        </form>
        <div className="flex flex-col gap-2 text-[13px] leading-6">
          <h3 className="text-[15px] font-semibold">{c.history}</h3>
          {!item.history.length && <p className="text-muted">{c.none}</p>}
          {item.history.map((h) => (
            <p key={h.id} className="border-t border-[var(--line)] pt-2 [overflow-wrap:anywhere]">
              <b>{c.conclusions[h.conclusion]}</b> · {h.version} · {h.langs.map((l) => t.langs[l]).join(" / ")}<br />
              {h.name}「{h.qualification}」 · {h.reviewedOn}{h.note && <span className="block whitespace-pre-wrap text-muted">{h.note}</span>}
              {h.minors.map((m) => <span key={m.createdAt + m.lang} className="block text-muted">{c.minor} · {t.langs[m.lang]} · {m.note}</span>)}
            </p>
          ))}
        </div>
      </div>
    </details>
  );
}
