"use client";

import { useState } from "react";
import { Reauth, type ReauthToken } from "@/components/privacy/Reauth";
import { passwordCopy } from "@/i18n/password";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { errorText } from "@/lib/talk";

const MIN_LENGTH = 8;
/** 服务端按字节计算，汉字等一个字占三个字节 */
const MAX_BYTES = 72;

export function PasswordInput({ label, value, onChange, autoComplete, disabled, hint }: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  autoComplete: "current-password" | "new-password";
  disabled?: boolean;
  hint?: string;
}) {
  const { locale } = useI18n();
  const copy = passwordCopy[locale];
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-2 text-sm">
      <label htmlFor={autoComplete}>{label}</label>
      <div className="relative">
        <input
          id={autoComplete}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={disabled}
          aria-describedby={hint ? `${autoComplete}-hint` : undefined}
          className="field !pr-20 text-[16px]"
          required
        />
        <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-1 min-w-16 rounded-full px-3 text-[13px] text-tab">
          {shown ? copy.hide : copy.show}
        </button>
      </div>
      {hint && <p id={`${autoComplete}-hint`} className="text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

/**
 * 设置或修改登录密码。刚用验证码登录的 10 分钟内（verified）直接填；
 * 否则先给登录邮箱发验证码，确认是本人。只填一遍，可以点「显示」核对。
 */
export function PasswordForm({ email, verified, onSaved }: { email: string; verified: boolean; onSaved: () => void }) {
  const { t, locale } = useI18n();
  const copy = passwordCopy[locale];
  const [needsCode, setNeedsCode] = useState(!verified);
  const [reauth, setReauth] = useState<ReauthToken | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const confirmed = !needsCode || (reauth !== null && new Date(reauth.expiresAt) > new Date());

  const save = async () => {
    if (busy) return;
    if (password.length < MIN_LENGTH) return setErr(copy.short);
    if (new TextEncoder().encode(password).length > MAX_BYTES) return setErr(copy.long);
    setBusy(true);
    setErr("");
    try {
      await api("/auth/password", { method: "PUT", body: { password, reauth: needsCode ? reauth?.token : undefined } });
      onSaved();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      if (code === "REAUTH_REQUIRED") {
        // 页面开得太久，验证过期了：重新验证，已经填的密码还在
        setNeedsCode(true);
        setReauth(null);
      }
      setErr(code === "PASSWORD_SHORT" ? copy.short : code === "PASSWORD_LONG" ? copy.long : errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {needsCode && <Reauth value={reauth} onVerified={(token) => { setReauth(token); setErr(""); }} />}
      {confirmed && (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          {/* 给密码管理器用：知道这个密码属于哪个账号 */}
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <PasswordInput label={copy.newLabel} hint={copy.rule} autoComplete="new-password" value={password} onChange={setPassword} disabled={busy} />
          <button type="submit" disabled={busy || !password} className="btn-primary">
            {busy ? t.common.loading : copy.save}
          </button>
        </form>
      )}
      {err && <p role="alert" className="text-[13px] text-danger">{err}</p>}
    </div>
  );
}
