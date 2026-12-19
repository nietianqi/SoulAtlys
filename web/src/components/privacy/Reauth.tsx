"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { errorText } from "@/lib/talk";

export type ReauthToken = { token: string; expiresAt: string };

/** 导出和注销前的重新验证（PRD F13）：给登录邮箱发验证码，验证后 10 分钟内有效 */
export function Reauth({ value, onVerified }: { value: ReauthToken | null; onVerified: (t: ReauthToken) => void }) {
  const { t, locale } = useI18n();
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (value && new Date(value.expiresAt) > new Date()) {
    const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(value.expiresAt));
    return (
      <p className="flex items-center gap-1.5 text-[13px] text-muted">
        <Icon name="check" size={15} className="text-tab" />
        {fmt(t.privacy.verified, { time })}
      </p>
    );
  }

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ devCode?: string }>("/privacy/reauth/start", { method: "POST" });
      setDevCode(r.devCode ?? null);
      setSent(true);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    setBusy(true);
    setErr(null);
    try {
      onVerified(await api<ReauthToken>("/privacy/reauth", { method: "POST", body: { code: code.trim() } }));
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-semibold">{t.privacy.verifyTitle}</p>
      <p className="text-[12px] leading-5 text-muted">{t.privacy.verifyLead}</p>
      {sent && (
        <label className="flex flex-col gap-1.5">
          <span className="sr-only">{t.privacy.code}</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={t.privacy.code}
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
      <div className="flex gap-2">
        {sent && (
          <button type="button" onClick={verify} disabled={busy || code.length !== 6} className="btn-primary flex-[2] !min-h-11 !text-[15px]">
            {t.privacy.verify}
          </button>
        )}
        <button type="button" onClick={send} disabled={busy} className={`${sent ? "glass flex-1 rounded-full text-[13px]" : "btn-primary flex-1 !text-[15px]"} min-h-11`}>
          {sent ? t.login.resend : t.privacy.sendCode}
        </button>
      </div>
    </div>
  );
}
