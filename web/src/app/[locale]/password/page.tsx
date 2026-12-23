"use client";

import Link from "next/link";
import { useState } from "react";
import { PasswordForm } from "@/components/account/PasswordForm";
import { TopBar } from "@/components/shell/TopBar";
import { passwordCopy } from "@/i18n/password";
import { useI18n } from "@/i18n/provider";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { useSession } from "@/lib/session";

type Status = { set: boolean; verified: boolean };

export default function PasswordPage() {
  // 离开页面后不留下填过的密码
  const visit = usePrivateVisit();
  return <Password key={visit} />;
}

/** 登录密码，从「我的」顶部的账号卡片进入：自愿设置，随时可以改用验证码登录 */
function Password() {
  const { t, href, locale } = useI18n();
  const copy = passwordCopy[locale];
  const { user, ready } = useSession();
  const status = useApi<Status>(user ? "/auth/password" : null);
  const [done, setDone] = useState(false);
  const s = status.data;

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={s ? (s.set ? copy.changeTitle : copy.setTitle) : copy.row} backHref={href("/me")} />
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <div className="mt-6 flex justify-center">
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/password")} className="btn-primary">
              {t.login.submit}
            </Link>
          </div>
        )}
        {status.loading && !s && <p className="text-center text-muted">{t.common.loading}</p>}
        {status.error && <p role="alert" className="text-center text-danger">{t.common.error}</p>}
        {user && s && (done ? (
          <>
            <p role="status" className="glass-strong rounded-[22px] px-4 py-4 text-[14px] leading-7">{s.set ? copy.changed : copy.saved}</p>
            <Link href={href("/me")} className="btn-primary">{copy.back}</Link>
          </>
        ) : (
          <>
            <p className="text-[14px] leading-7 text-muted">{s.set ? copy.changeLead : copy.setLead}</p>
            <PasswordForm email={user.email} verified={s.verified} onSaved={() => setDone(true)} />
          </>
        ))}
      </div>
    </main>
  );
}
