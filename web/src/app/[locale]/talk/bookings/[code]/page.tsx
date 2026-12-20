"use client";
import { appendGoal } from "@/lib/records";
import { useSession } from "@/lib/session";
import { pause } from "@/i18n/pause";

import { care } from "@/i18n/care";
import { SmallStep } from "@/components/SmallStep";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { Glyph, Notice, SectionTitle } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { errorText, formatClock, formatSlot, yen, type Booking, type ChangeOptions } from "@/lib/talk";

/** 预约详情（PRD F10）：进入会谈室、给对方的一句话、取消或改期、结束后的有效时长和退款 */
export default function BookingDetailPage() {
  const visit = usePrivateVisit();
  const {user,ready} = useSession();
  const {code} = useParams<{code:string}>();
  return ready ? <PrivateBooking key={`${user?.id ?? "guest"}-${code}-${visit}`}/> : null;
}

function PrivateBooking() {
  const { code } = useParams<{ code: string }>();
  const { t, href, locale } = useI18n();
  const booking = useApi<Booking>(`/talk/bookings/${code}`, locale);
  const b = booking.data;
  const changeable = b?.status === "BOOKED";
  const change = useApi<ChangeOptions>(changeable ? `/talk/bookings/${code}/change` : null, locale);
  const [err, setErr] = useState<string | null>(null);
  // 分享面板按授权版本重建；冲突提示放在这里，刷新数据后仍然留着
  const [shareNote, setShareNote] = useState("");
  const c = care[locale];

  const act = async (fn: () => Promise<unknown>) => {
    setErr(null);
    try {
      await fn();
      booking.reload();
      change.reload();
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  const cancel = (refund: number) => {
    if (!window.confirm(fmt(t.bookings.cancelConfirm, { refund: yen(refund, locale) }))) return;
    act(() => api(`/talk/bookings/${code}/cancel`, { method: "POST" }));
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.bookings.title} backHref={href("/bookings")} />
      {booking.error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{errorText(t, booking.error)}</Notice>
        </div>
      )}
      {b && (
        <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <section className="glass flex flex-col gap-3 rounded-[24px] p-5">
            <div className="flex items-center gap-3">
              <Glyph text={b.provider.glyph} size={48} />
              <div className="flex flex-1 flex-col">
                <span className="text-[17px] font-semibold">{b.provider.name}</span>
                <span className="text-[12px] text-muted">
                  {b.kind === "COUNSELOR" ? t.talk.counsel : t.talk.listen}
                  {b.provider.qualification && ` · ${b.provider.qualification}`}
                </span>
              </div>
              <span className="rounded-full bg-[var(--chip-on)] px-2.5 py-1 text-[12px]">{t.bookings.status[b.status]}</span>
            </div>
            <p className="text-[18px] font-semibold">
              {formatSlot(b.startsAt, locale)} – {formatClock(b.endsAt, locale)}
              <span className="ml-2 text-[12px] font-normal text-soft">{t.provider.tokyo}</span>
            </p>
            <p className="text-[13px] text-muted">
              {t.langs[b.lang]} · {t.modes[b.mode]} · {fmt(t.talk.price, { price: yen(b.price, locale), minutes: b.minutes })}
            </p>
            <p className="text-[12px] text-soft">{fmt(t.bookings.code, { code: b.code })}</p>
          </section>

          {b.canEnter ? (
            <Link href={href(`/talk/room/${b.code}`)} className="btn-primary w-full">
              {t.bookings.enter}
            </Link>
          ) : (
            ["BOOKED", "IN_PROGRESS"].includes(b.status) && (
              <p className="text-center text-[13px] text-muted">{fmt(t.bookings.opensAt, { time: formatSlot(b.opensAt, locale) })}</p>
            )
          )}

          {b.absentParty && b.status === "NO_SHOW_REVIEW" && <Notice tone="accent">{t.bookings.absent[b.absentParty]}</Notice>}
          {b.effectiveMinutes !== null && (
            <Notice>
              {fmt(t.bookings.effective, { n: b.effectiveMinutes })}
              {b.order && b.order.refunded > 0 && ` · ${fmt(t.bookings.refunded, { n: yen(b.order.refunded, locale) })}`}
            </Notice>
          )}
          {b.status === "CANCELLED" && b.order && b.order.refunded > 0 && <Notice>{fmt(t.bookings.refunded, { n: yen(b.order.refunded, locale) })}</Notice>}
          {b.referral && (
            <div className="glass flex items-center gap-3 rounded-[20px] px-4 py-3 text-[14px]">
              <span className="flex-1">{t.bookings.referral}</span>
              <Link href={href("/talk?type=counsel")} className="font-semibold text-tab">
                {t.bookings.toCounsel}
              </Link>
            </div>
          )}

          {["BOOKED", "IN_PROGRESS"].includes(b.status) && (
            <SharePanel
              key={`${b.code}-${b.shareVersion}`}
              b={b}
              note={shareNote}
              update={(v) => {
                setShareNote("");
                booking.setData(v);
              }}
              conflict={() => {
                setShareNote(c.changed);
                booking.reload();
              }}
            />
          )}
          {b.canReview && (
            <section className="glass flex flex-col gap-3 rounded-[22px] p-4">
              <SectionTitle>{c.fit}</SectionTitle>
              <p className="text-sm text-muted">{c.internal}</p>
              <div className="grid grid-cols-3 gap-2">
                {(["GOOD", "NEUTRAL", "MISMATCH"] as const).map(fit => (
                  <button key={fit} disabled={booking.loading} aria-pressed={b.fit === fit}
                    className="glass min-h-12 rounded-2xl px-1 text-sm aria-pressed:ring-2 aria-pressed:ring-tab"
                    onClick={() => act(() => api(`/talk/bookings/${code}/fit`, { method: "PUT", body: { fit } }))}>{c[fit]}</button>
                ))}
              </div>
              {b.fit && <p role="status" className="text-xs text-muted">{c.sent}</p>}
              <SmallStep area={b.direction} />
              {b.fit !== "MISMATCH" && (
                <Link className="btn-ghost glass" href={href(`/talk/p/${b.provider.id}`)} onClick={() =>
                  scratch.set("talkPick", { providerId: b.provider.id, lang: b.lang, direction: b.direction, mode: b.mode, source: "DIRECT" })}>{c.same}</Link>
              )}
              <Link className="btn-ghost glass" href={href(`/talk?kind=${b.kind}&lang=${b.lang}&mode=${b.mode}&direction=${b.direction ?? ""}&exclude=${b.provider.id}`)}>{c.other}</Link>
              <Link className="min-h-11 content-center text-center text-sm text-muted" href={href("/bookings")}>{c.later}</Link>
            </section>
          )}

          {changeable && change.data && (
            <section className="flex flex-col gap-3">
              <SectionTitle>{t.bookings.change}</SectionTitle>
              <Notice>{t.bookings.window[change.data.window]}</Notice>
              {change.data.canReschedule && (
                <>
                  {change.data.window === "LATE" && <p className="text-[13px] text-muted">{fmt(t.bookings.rescheduleLeft, { n: change.data.reschedulesLeft })}</p>}
                  {change.data.slots.length === 0 && <p className="text-[13px] text-muted">{t.bookings.noSlots}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    {change.data.slots.slice(0, 12).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => act(() => api(`/talk/bookings/${code}/reschedule`, { method: "POST", body: { slotId: s.id } }))}
                        className="glass min-h-11 rounded-[14px] px-2 text-[13px]"
                      >
                        {formatSlot(s.startsAt, locale)}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {change.data.canCancel && (
                <button type="button" onClick={() => cancel(change.data!.refund)} className="btn-ghost glass w-full text-danger">
                  {fmt(t.bookings.cancel, { refund: yen(change.data.refund, locale) })}
                </button>
              )}
            </section>
          )}
          {err && <Notice tone="danger">{err}</Notice>}
        </div>
      )}
    </main>
  );
}


function SharePanel({ b, note, update, conflict }: { b: Booking; note: string; update: (v: Booking) => void; conflict: () => void }) {
  const { t, locale } = useI18n();
  const c = care[locale];
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (revoke: boolean) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      update(await api<Booking>(`/talk/bookings/${b.code}/share${revoke ? `?version=${b.shareVersion}` : ""}`, revoke
        ? { method: "DELETE" }
        : { method: "PUT", body: { text: text.trim(), version: b.shareVersion } }));
    } catch (e) {
      if (e instanceof ApiError && e.code === "SHARE_CHANGED") conflict();
      else setError(errorText(t, e));
    } finally { setBusy(false); }
  };
  const active = Boolean(b.shareText && !b.shareRevoked);
  return (
    <section className="glass flex flex-col gap-3 rounded-[22px] p-4">
      <SectionTitle>{active ? c.active : t.bookings.shareTitle}</SectionTitle>
      <p className="text-[13px] leading-6 text-muted">{c.draft}</p>
      {active || preview ? (
        <>
          <p className="text-sm font-medium">{b.provider.name} · {formatSlot(b.startsAt, locale)} · {b.code}</p>
          <blockquote className="whitespace-pre-wrap break-words rounded-2xl bg-[var(--chip-on)] p-4">{active ? b.shareText : text.trim()}</blockquote>
          {active ? (
            <button disabled={busy} onClick={() => submit(true)} className="btn-ghost glass text-danger">{t.bookings.shareRevoke} · {c.revoke}</button>
          ) : (
            <>
              <button disabled={busy} className="btn-primary" onClick={() => submit(false)}>{c.confirm}</button>
              <button disabled={busy} className="min-h-11 text-tab" onClick={() => setPreview(false)}>{t.common.back}</button>
            </>
          )}
        </>
      ) : (
        <>
          {b.shareRevoked && <p role="status" className="text-sm text-tab">{t.bookings.shareRevoked}</p>}
          <details className="glass rounded-2xl p-3">
            <summary className="cursor-pointer text-sm font-semibold">{pause[locale].prep}</summary>
            <p className="my-2 text-xs text-muted">{pause[locale].intro}</p>
            {pause[locale].goals.map(goal=>{
              const next=appendGoal(text,goal);
              return <button key={goal} disabled={next===null} onClick={()=>{if(next!==null) setText(next);}}
                className="min-h-11 w-full text-left text-sm text-tab disabled:opacity-50">{goal} ＋</button>;
            })}
            {pause[locale].goals.some(goal=>!text.includes(goal) && appendGoal(text,goal)===null) && <p className="text-xs text-muted">{pause[locale].full}</p>}
          </details>
          <span className="text-right text-xs text-muted">{text.length}/200</span>
          <textarea autoComplete="off" value={text} aria-label={t.bookings.shareTitle} maxLength={200} rows={3}
            className="field" placeholder={t.book.sharePlaceholder} onChange={e => setText(e.target.value)} />
          <button disabled={!text.trim()} className="btn-ghost glass" onClick={() => setPreview(true)}>{c.preview}</button>
        </>
      )}
      {(error || note) && <p role="alert" className="text-sm text-danger">{error || note}</p>}
    </section>
  );
}
