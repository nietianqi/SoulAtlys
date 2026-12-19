"use client";

import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { errorText } from "@/lib/talk";

type Status = { ticket: string; status: "DONE" | "PROCESSING"; createdAt: string; doneAt: string | null };

/** 凭工单号和原邮箱查询注销进度（PRD F13）：不需要登录，先给原邮箱发验证码 */
export default function TicketPage() {
  const { t, href, locale } = useI18n();
  const [ticket, setTicket] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<Status | null>(null);
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ devCode?: string }>("/auth/email/start", { method: "POST", body: { email: email.trim() }, locale });
      setDevCode(r.devCode ?? null);
      setSent(true);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const lookup = async () => {
    setBusy(true);
    setErr(null);
    try {
      setResult(await api<Status>("/privacy/closure/lookup", { method: "POST", body: { ticket: ticket.trim(), email: email.trim(), code: code.trim() } }));
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.privacy.ticket} backHref={href("/me")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {result ? (
          <section className="glass-strong flex flex-col gap-2 rounded-[22px] px-4 py-4">
            <h1 className="serif text-[20px] font-bold">{t.privacy.statuses[result.status]}</h1>
            <p className="text-[14px]">{fmt(t.privacy.ticketNo, { ticket: result.ticket })}</p>
            <p className="text-[13px] text-muted">{fmt(t.privacy.createdAt, { time: when(result.createdAt) })}</p>
            {result.doneAt && <p className="text-[13px] text-muted">{fmt(t.privacy.doneAt, { time: when(result.doneAt) })}</p>}
            {result.status === "PROCESSING" && <p className="text-[13px] leading-6 text-muted">{t.privacy.closedProcessing}</p>}
          </section>
        ) : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold">{t.privacy.ticketLabel}</span>
              <input value={ticket} onChange={(e) => setTicket(e.target.value.toUpperCase())} maxLength={20} placeholder="C261219-XXXXX" className="field rounded-full text-[16px]" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold">{t.privacy.email}</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="email" className="field rounded-full text-[16px]" />
            </label>
            {sent && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[14px] font-semibold">{t.privacy.code}</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="field rounded-full text-[16px] tracking-[0.3em]"
                />
              </label>
            )}
            {devCode && <p className="rounded-xl bg-[var(--chip-on)] px-3 py-2 text-[13px] text-muted">{fmt(t.login.devCode, { code: devCode })}</p>}
            {err && (
              <p role="alert" className="text-[13px] text-danger">
                {err}
              </p>
            )}
            {sent ? (
              <button type="button" onClick={lookup} disabled={busy || !ticket.trim() || code.length !== 6} className="btn-primary">
                {t.privacy.lookup}
              </button>
            ) : (
              <button type="button" onClick={send} disabled={busy || !email.includes("@") || !ticket.trim()} className="btn-primary">
                {t.privacy.sendCode}
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
