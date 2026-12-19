"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { User } from "@/lib/types";

export default function LoginPage() {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [terms, setTerms] = useState(false);
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage(t.login.invalidEmail);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ sent: boolean; devCode?: string }>("/auth/email/start", { method: "POST", body: { email }, locale });
      setSent(true);
      setDevCode(r.devCode ?? null);
      setMessage(t.login.codeSent);
    } catch {
      setMessage(t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ token: string; user: User }>("/auth/email/verify", {
        method: "POST",
        body: { email, code, acceptTerms: terms, locale },
      });
      signIn(r.token, r.user);
      const back = scratch.get<string>("returnTo") ?? "/me";
      scratch.remove("returnTo");
      router.replace(href(back));
    } catch (e) {
      const c = e instanceof ApiError ? e.code : "";
      setMessage(c === "TERMS_REQUIRED" ? t.login.termsRequired : c === "CODE_INVALID" ? t.login.invalidCode : t.common.error);
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.login.title} />
      <form
        className="flex flex-1 flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]"
        onSubmit={(e) => {
          e.preventDefault();
          if (sent) verify();
          else send();
        }}
      >
        <p className="serif mt-4 text-[22px] font-bold leading-9">{t.login.lead}</p>

        <label className="flex flex-col gap-1.5 text-[14px] font-medium">
          {t.login.email}
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
            required
          />
        </label>

        {sent && (
          <>
            <label className="flex flex-col gap-1.5 text-[14px] font-medium">
              {t.login.code}
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="field tracking-[0.4em]"
                required
              />
            </label>
            <label className="flex min-h-11 items-start gap-3 text-[14px] leading-6">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--tab-active)]" />
              {t.login.terms}
            </label>
          </>
        )}

        {devCode && <p className="rounded-xl bg-[var(--chip-on)] px-3 py-2 text-[13px] text-muted">{fmt(t.login.devCode, { code: devCode })}</p>}
        {message && (
          <p role="status" className="text-[13px] text-muted">
            {message}
          </p>
        )}

        <button type="submit" disabled={busy || (sent && code.length !== 6)} className="btn-primary mt-auto">
          {sent ? t.login.submit : t.login.sendCode}
        </button>
        {sent && (
          <button type="button" onClick={send} disabled={busy} className="btn-ghost">
            {t.login.resend}
          </button>
        )}
        <button type="button" onClick={() => router.back()} className="btn-ghost text-muted">
          {t.login.later}
        </button>
      </form>
    </main>
  );
}
