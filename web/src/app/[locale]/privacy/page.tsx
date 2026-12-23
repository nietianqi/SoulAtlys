"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { Reauth, type ReauthToken } from "@/components/privacy/Reauth";
import { TopBar } from "@/components/shell/TopBar";
import { ads } from "@/i18n/ads";
import { fmt, useI18n } from "@/i18n/provider";
import { api, downloadFile } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import { errorText } from "@/lib/talk";

type Category = "RECORDS" | "MOODS" | "QUIZZES" | "NOTIFICATIONS" | "POSTS" | "COMMENTS" | "BOOKINGS";
type Scope = "RECORDS" | "MOODS" | "QUIZZES" | "COMMUNITY" | "BOOKINGS" | "NOTIFICATIONS";
type ExportDto = { code: string; scopes: Scope[]; from: string | null; to: string | null; createdAt: string; expiresAt: string };
type Summary = {
  counts: Record<Category, number>;
  birthday: boolean;
  shares: { bookingCode: string; kind: string; startsAt: string; text: string }[];
  exports: ExportDto[];
};

const CLEARABLE: Category[] = ["RECORDS", "MOODS", "QUIZZES", "NOTIFICATIONS"];
const SCOPES: Scope[] = ["RECORDS", "MOODS", "QUIZZES", "COMMUNITY", "BOOKINGS", "NOTIFICATIONS"];

/** 隐私中心（PRD F13）：我的数据、授权、导出、注销入口。只处理本人的数据 */
export default function PrivacyPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const summary = useApi<Summary>(user ? "/privacy" : null, locale);
  const [err, setErr] = useState<string | null>(null);
  const s = summary.data;
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  const clear = async (c: Category) => {
    if (!s) return;
    const ask = fmt(t.privacy.clearConfirm, { name: t.privacy.categories[c], n: s.counts[c] });
    if (!window.confirm(c === "QUIZZES" ? `${ask}\n${t.privacy.clearQuizzes}` : ask)) return;
    setErr(null);
    try {
      await api(`/privacy/data/${c}`, { method: "DELETE" });
      summary.reload();
    } catch (e) {
      setErr(errorText(t, e));
    }
  };
  const deleteBirthday = async () => {
    if (!window.confirm(t.me.deleteBirthdayConfirm)) return;
    await api("/me/birthday", { method: "DELETE" });
    summary.reload();
  };

  if (ready && !user) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.privacy.title} backHref={href("/me")} />
        <div className="mt-6 flex flex-col items-center gap-4 px-5 text-center">
          <p className="text-[14px] leading-6 text-muted">{t.me.loginHint}</p>
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/privacy")} className="btn-primary">
            {t.login.submit}
          </Link>
          <Link href={href("/privacy/ticket")} className="min-h-11 text-[13px] text-muted underline">
            {t.privacy.ticket}
          </Link>
          <LegalLinks />
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.privacy.title} backHref={href("/me")} />
      <div className="flex flex-col gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <p className="text-[13px] leading-6 text-muted">{t.privacy.lead}</p>
        {process.env.NEXT_PUBLIC_ADSENSE_CLIENT && <Link href={href("/ads")} className="flex min-h-11 items-center justify-between text-[14px] text-tab">
          {ads[locale].title}<Icon name="chevronRight" size={16} />
        </Link>}
        {summary.loading && !s && <p className="text-center text-muted">{t.common.loading}</p>}
        {summary.error && <p className="text-center text-danger">{t.common.error}</p>}
        {err && (
          <p role="alert" className="text-sm text-danger">
            {err}
          </p>
        )}

        {s && (
          <section aria-labelledby="pv-data" className="flex flex-col gap-2">
            <h2 id="pv-data" className="serif px-1 text-[18px] font-semibold">
              {t.privacy.data}
            </h2>
            <ul className="glass flex flex-col rounded-[22px] px-4">
              {CLEARABLE.map((c) => (
                <li key={c} className="flex min-h-14 items-center gap-3 border-b border-line">
                  <span className="flex-1 text-[15px]">{t.privacy.categories[c]}</span>
                  <span className="text-[13px] text-muted">{fmt(t.privacy.count, { n: s.counts[c] })}</span>
                  <button
                    type="button"
                    onClick={() => clear(c)}
                    disabled={s.counts[c] === 0}
                    className="min-h-10 rounded-full px-3 text-[13px] text-danger disabled:opacity-30"
                  >
                    {t.privacy.clear}
                  </button>
                </li>
              ))}
              {(["POSTS", "COMMENTS"] as const).map((c) => (
                <li key={c} className="flex min-h-14 items-center gap-3 border-b border-line">
                  <span className="flex-1 text-[15px]">{t.privacy.categories[c]}</span>
                  <span className="text-[13px] text-muted">{fmt(t.privacy.count, { n: s.counts[c] })}</span>
                  {features.community && s.counts[c] > 0 && (
                    <Link href={href("/community/me")} aria-label={t.privacy.manageInCommunity} className="flex size-10 items-center justify-center">
                      <Icon name="chevronRight" size={16} />
                    </Link>
                  )}
                </li>
              ))}
              <li className="flex flex-col gap-1 border-b border-line py-3">
                <span className="flex items-center gap-3">
                  <span className="flex-1 text-[15px]">{t.privacy.categories.BOOKINGS}</span>
                  <span className="text-[13px] text-muted">{fmt(t.privacy.count, { n: s.counts.BOOKINGS })}</span>
                </span>
                <span className="text-[12px] leading-5 text-soft">{t.privacy.bookingsKept}</span>
              </li>
              <li className="flex min-h-14 items-center gap-3">
                <span className="flex-1 text-[15px]">{t.privacy.birthday}</span>
                {s.birthday ? (
                  <button type="button" onClick={deleteBirthday} className="min-h-10 rounded-full px-3 text-[13px] text-danger">
                    {t.me.deleteBirthday}
                  </button>
                ) : (
                  <span className="text-[13px] text-muted">{t.privacy.birthdayNone}</span>
                )}
              </li>
            </ul>
          </section>
        )}

        {s && (
          <section aria-labelledby="pv-shares" className="flex flex-col gap-2">
            <h2 id="pv-shares" className="serif px-1 text-[18px] font-semibold">
              {t.privacy.shares}
            </h2>
            {s.shares.length === 0 ? (
              <p className="glass rounded-[20px] px-4 py-3 text-[13px] leading-6 text-muted">{t.privacy.sharesEmpty}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {s.shares.map((sh) => (
                  <li key={sh.bookingCode} className="glass flex flex-col gap-1 rounded-[20px] px-4 py-3">
                    <span className="text-[12px] text-muted">{fmt(t.privacy.shareItem, { time: when(sh.startsAt) })}</span>
                    <span className="text-[14px] leading-6">{sh.text}</span>
                    <span className="flex items-center gap-2">
                      <span className="flex-1 text-[12px] leading-5 text-soft">{t.privacy.shareHint}</span>
                      <Link href={href(`/talk/bookings/${sh.bookingCode}`)} className="min-h-10 shrink-0 content-center text-[13px] font-semibold text-tab">
                        {t.privacy.revoke}
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {s && <ExportSection exports={s.exports} onCreated={summary.reload} when={when} />}

        {s && (
          <section aria-labelledby="pv-close" className="flex flex-col gap-2">
            <h2 id="pv-close" className="serif px-1 text-[18px] font-semibold">
              {t.privacy.close}
            </h2>
            <Link href={href("/privacy/close")} className="glass flex min-h-14 items-center gap-3 rounded-[22px] px-4">
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-[15px] text-danger">{t.privacy.close}</span>
                <span className="text-[12px] leading-5 text-soft">{t.privacy.closeLead}</span>
              </span>
              <Icon name="chevronRight" size={18} />
            </Link>
          </section>
        )}
        <LegalLinks />
      </div>
    </main>
  );
}

/** 个人导出：先重新验证，再选类别和日期范围；文件 24 小时内有效，下载时再核对归属 */
function ExportSection({ exports, onCreated, when }: { exports: ExportDto[]; onCreated: () => void; when: (iso: string) => string }) {
  const { t } = useI18n();
  const [reauth, setReauth] = useState<ReauthToken | null>(null);
  const [scopes, setScopes] = useState<Scope[]>(["RECORDS", "MOODS"]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const verified = reauth !== null && new Date(reauth.expiresAt) > new Date();
  const toggle = (sc: Scope) => setScopes((cur) => (cur.includes(sc) ? cur.filter((x) => x !== sc) : [...cur, sc]));

  const create = async () => {
    if (!reauth) return;
    setBusy(true);
    setErr(null);
    try {
      await api("/privacy/exports", { method: "POST", body: { reauth: reauth.token, scopes, from: from || null, to: to || null } });
      onCreated();
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const download = async (code: string) => {
    setErr(null);
    try {
      await downloadFile(`/privacy/exports/${code}`, "soulatlys-export.json");
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  return (
    <section aria-labelledby="pv-export" className="flex flex-col gap-2">
      <h2 id="pv-export" className="serif px-1 text-[18px] font-semibold">
        {t.privacy.export}
      </h2>
      <div className="glass flex flex-col gap-3 rounded-[22px] px-4 py-4">
        <p className="text-[12px] leading-5 text-muted">{t.privacy.exportLead}</p>
        <Reauth value={reauth} onVerified={setReauth} />
        {verified && (
          <>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-[13px] font-semibold">{t.privacy.scopes}</legend>
              {SCOPES.map((sc) => (
                <label key={sc} className="flex min-h-10 items-center gap-3">
                  <input type="checkbox" checked={scopes.includes(sc)} onChange={() => toggle(sc)} className="size-5 accent-[var(--tab-active)]" />
                  <span className="text-[14px]">{t.privacy.scopeNames[sc]}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-[13px] font-semibold">{t.privacy.range}</legend>
              <div className="flex gap-2">
                <label className="flex flex-1 flex-col gap-1">
                  <span className="text-[12px] text-muted">{t.privacy.from}</span>
                  <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field rounded-full text-[15px]" />
                </label>
                <label className="flex flex-1 flex-col gap-1">
                  <span className="text-[12px] text-muted">{t.privacy.to}</span>
                  <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field rounded-full text-[15px]" />
                </label>
              </div>
            </fieldset>
            <button type="button" onClick={create} disabled={busy || scopes.length === 0} className="btn-primary !text-[15px]">
              {t.privacy.create}
            </button>
          </>
        )}
        {err && (
          <p role="alert" className="text-[13px] text-danger">
            {err}
          </p>
        )}
      </div>
      {exports.length > 0 && (
        <ul className="flex flex-col gap-2">
          <li className="px-1 text-[13px] font-semibold">{t.privacy.exports}</li>
          {exports.map((x) => (
            <li key={x.code} className="glass flex items-center gap-3 rounded-[20px] px-4 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[14px]">{x.scopes.map((sc) => t.privacy.scopeNames[sc]).join(" · ")}</span>
                <span className="text-[12px] text-soft">{fmt(t.privacy.expires, { time: when(x.expiresAt) })}</span>
              </span>
              <button type="button" onClick={() => download(x.code)} className="glass-strong min-h-10 shrink-0 rounded-full px-4 text-[13px] font-semibold">
                {t.privacy.download}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
