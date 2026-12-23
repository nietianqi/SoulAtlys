"use client";

import Link from "next/link";
import { useState } from "react";
import { Reauth, type ReauthToken } from "@/components/privacy/Reauth";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api, setToken } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";
import { features } from "@/lib/stage";
import { unlock } from "@/i18n/unlock";

type Preview = {
  openItems: { type: "BOOKING" | "REFUND"; code: string; status: string; at: string }[];
  retained: ("BOOKINGS" | "REPORTS" | "EVIDENCE")[];
  blocked: boolean;
};
type Closed = { ticket: string; status: "DONE" | "PROCESSING" };

/**
 * 注销（PRD F13）：确认前先列出还没处理完的预约和退款、会删除和会保留的项目；重新验证后执行。
 * 注销后所有设备退出登录，这台设备上的登录信息也一并清除；显示工单号，可凭工单号和原邮箱查询进度。
 */
export default function ClosePage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const preview = useApi<Preview>(user ? "/privacy/closure" : null, locale);
  const [reauth, setReauth] = useState<ReauthToken | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [closed, setClosed] = useState<Closed | null>(null);
  const p = preview.data;
  const verified = reauth !== null && new Date(reauth.expiresAt) > new Date();
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  const close = async () => {
    if (!reauth || !agree) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<Closed>("/privacy/closure", { method: "POST", body: { reauth: reauth.token } });
      // 服务端已撤销全部登录；这台设备上的凭证和临时数据一并清掉。整页跳转时会话随之重置
      setToken(null);
      for (const k of Object.keys(sessionStorage)) if (k.startsWith("sa.")) sessionStorage.removeItem(k);
      localStorage.removeItem("sa.hidePending");
      setClosed(r);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  if (closed) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.privacy.closedTitle} />
        <div className="flex flex-col gap-4 px-5 pb-8">
          <h1 className="serif text-[22px] font-bold">{t.privacy.statuses[closed.status]}</h1>
          <p className="text-[14px] leading-7 text-muted">{closed.status === "DONE" ? t.privacy.closedDone : t.privacy.closedProcessing}</p>
          <p className="glass-strong rounded-[18px] px-4 py-3 text-center text-[17px] font-semibold tracking-wider">{fmt(t.privacy.ticketNo, { ticket: closed.ticket })}</p>
          <p className="text-[13px] leading-6 text-muted">{t.privacy.ticketHint}</p>
          <a href={href("/privacy/ticket")} className="glass min-h-12 content-center rounded-full text-center text-[15px]">
            {t.privacy.ticket}
          </a>
          <a href={href("/")} className="btn-primary">
            {t.privacy.backHome}
          </a>
        </div>
      </main>
    );
  }

  if (ready && !user) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.privacy.close} backHref={href("/privacy")} />
        <div className="mt-6 flex flex-col items-center gap-4 px-5 text-center">
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/privacy/close")} className="btn-primary">
            {t.login.submit}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.privacy.close} backHref={href("/privacy")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <p className="text-[14px] leading-7">{t.privacy.closeLead}</p>
        {preview.loading && !p && <p className="text-center text-muted">{t.common.loading}</p>}
        {preview.error && <p className="text-center text-danger">{t.common.error}</p>}

        {p && (
          <>
            <section aria-labelledby="cl-open" className="glass flex flex-col gap-2 rounded-[22px] px-4 py-4">
              <h2 id="cl-open" className="text-[15px] font-semibold">
                {t.privacy.openItems}
              </h2>
              {p.openItems.length === 0 ? (
                <p className="text-[13px] text-muted">{t.privacy.noOpenItems}</p>
              ) : (
                <>
                  <ul className="flex flex-col gap-1">
                    {p.openItems.map((o) => (
                      <li key={o.code} className="flex items-center gap-2 text-[14px]">
                        <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[12px]">{t.privacy.openTypes[o.type]}</span>
                        {o.type === "BOOKING" ? (
                          <Link href={href(`/talk/bookings/${o.code}`)} className="font-semibold text-tab">
                            {o.code}
                          </Link>
                        ) : (
                          <span className="font-semibold">{o.code}</span>
                        )}
                        <span className="text-[12px] text-muted">{when(o.at)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[12px] leading-5 text-soft">{t.privacy.openItemsHint}</p>
                </>
              )}
            </section>

            <section aria-labelledby="cl-delete" className="glass flex flex-col gap-2 rounded-[22px] px-4 py-4">
              <h2 id="cl-delete" className="text-[15px] font-semibold">
                {t.privacy.willDelete}
              </h2>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] leading-6 text-muted">
                {t.privacy.willDeleteList.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              {features.membership && <p className="text-[13px] leading-6 text-muted">{unlock[locale].closing}</p>}
            </section>

            {p.retained.length > 0 && (
              <section aria-labelledby="cl-keep" className="glass flex flex-col gap-2 rounded-[22px] px-4 py-4">
                <h2 id="cl-keep" className="text-[15px] font-semibold">
                  {t.privacy.retained}
                </h2>
                <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] leading-6 text-muted">
                  {p.retained.map((r) => (
                    <li key={r}>{t.privacy.retainedNames[r]}</li>
                  ))}
                </ul>
              </section>
            )}

            {p.blocked ? (
              <p role="alert" className="glass-strong rounded-[18px] px-4 py-3 text-[14px] leading-6 text-danger">
                {t.privacy.blocked}
              </p>
            ) : (
              <div className="glass-strong flex flex-col gap-3 rounded-[22px] px-4 py-4">
                <Reauth value={reauth} onVerified={setReauth} />
                {verified && (
                  <>
                    <label className="flex min-h-11 items-center gap-3">
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="size-5 accent-[var(--tab-active)]" />
                      <span className="text-[14px]">{t.privacy.confirm}</span>
                    </label>
                    <button
                      type="button"
                      onClick={close}
                      disabled={!agree || busy}
                      className="min-h-12 rounded-full bg-[#c4513a] text-[16px] font-semibold text-white disabled:opacity-40"
                    >
                      {t.privacy.closeNow}
                    </button>
                  </>
                )}
                {err && (
                  <p role="alert" className="text-[13px] text-danger">
                    {err}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
