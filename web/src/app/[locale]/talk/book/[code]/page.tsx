"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Glyph, Notice } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { countdown, errorText, formatSlot, useNow, yen, type Booking } from "@/lib/talk";

import { payment } from "@/i18n/payment";
import { useSession } from "@/lib/session";
import type { Sales } from "@/lib/talk";

/** 确认预约并支付（PRD F09）：锁定 10 分钟，倒计时以服务端时间为准；支付结果以服务端通知为准 */
export default function BookPage() {
  const {ready,user}=useSession();
  const visit=usePrivateVisit();
  return ready ? <PrivateBook key={String(user?.id)+"-"+visit}/> : null;
}

function PrivateBook() {
  const { code } = useParams<{ code: string }>();
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const booking = useApi<Booking>(`/talk/bookings/${code}`, locale);
  const b = booking.data;

  // 已经付过款的单直接看结果
  useEffect(() => {
    if (b && b.status !== "LOCKED" && b.status !== "LOCK_EXPIRED") router.replace(href(`/talk/bookings/${b.code}/result`));
  }, [b, router, href]);

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.book.title} />
      {booking.loading && !b && <p className="mt-20 text-center text-muted">{t.common.loading}</p>}
      {booking.error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{errorText(t, booking.error)}</Notice>
        </div>
      )}
      {b && (b.status === "LOCKED" || b.status === "LOCK_EXPIRED") && <Confirm booking={b} />}
    </main>
  );
}

function Confirm({ booking: b }: { booking: Booking }) {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const now = useNow(1000);
  // 用服务端时间校正本机时钟
  const [offset] = useState(() => Date.parse(b.serverNow) - Date.now());
  const left = now === null ? null : Date.parse(b.lockUntil) - (now + offset);
  const expired = b.status === "LOCK_EXPIRED" || (left !== null && left <= 0);

  const sales=useApi<Sales>("/talk/open",locale);
  const copy=payment[locale];
  const disclosure=process.env.NEXT_PUBLIC_BOOKING_DISCLOSURE_URL;
  const seconds=sales.data?.closeSeconds??0;
  const closing=left!==null && left<=seconds*1000;
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pay = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api<{ orderNo: string; next: string }>(`/talk/bookings/${b.code}/pay`, { method: "POST", locale, body: { method:"CARD" } });
      if (res.next.startsWith("/talk/pay/sandbox?")) scratch.set("payingCode", b.code);
      if (res.next.startsWith("https://")) window.location.assign(res.next);
      else if (res.next.startsWith("/talk/pay/sandbox?")) router.push(href(res.next));
      else router.replace(href(`/talk/bookings/${b.code}/result`));
    } catch (e) {
      if (e instanceof ApiError && e.code==="PAYMENT_PENDING") return router.replace(href(`/talk/bookings/${b.code}/result`));
      setErr(e instanceof ApiError && e.code==="SALES_CLOSED" ? copy.closed : errorText(t, e));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
      <section className="glass flex flex-col gap-3 rounded-[24px] p-5">
        <div className="flex items-center gap-3">
          <Glyph text={b.provider.glyph} size={48} />
          <div className="flex flex-col">
            <span className="text-[17px] font-semibold">{b.provider.name}</span>
            <span className="text-[12px] text-muted">
              {b.kind === "COUNSELOR" ? t.talk.counsel : t.talk.listen}
              {b.provider.qualification && ` · ${b.provider.qualification}`}
            </span>
          </div>
        </div>
        <dl className="grid grid-cols-[5rem_1fr] gap-y-1.5 text-[14px]">
          <dt className="text-muted">{t.provider.tokyo}</dt>
          <dd>{formatSlot(b.startsAt, locale)}</dd>
          <dt className="text-muted">{t.provider.languages}</dt>
          <dd>{t.langs[b.lang]}</dd>
          <dt className="text-muted">{t.provider.modes}</dt>
          <dd>{t.modes[b.mode]}</dd>
        </dl>
        <p className="border-t border-line pt-3 text-right text-[17px] font-semibold">{fmt(t.talk.price, { price: yen(b.price, locale), minutes: b.minutes })}</p>
      </section>

      {expired ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-muted">{t.book.lockExpired}</p>
          <Link href={href(`/talk/p/${b.provider.id}`)} className="btn-primary">
            {t.book.rePick}
          </Link>
        </div>
      ) : (
        <>
          <p className="text-center text-[14px] text-accent">
            <Icon name="lock" size={14} className="mr-1 inline" />
            {fmt(seconds ? copy.payLeft : t.book.lockLeft, { time: left === null ? "10:00" : countdown(Math.max(0,left-seconds*1000)) })}
          </p>

          {b.kind === "LISTENER" && <Notice>{t.talk.notTherapy}</Notice>}

          {sales.data?.sales ? <Notice>{closing ? <Link className="underline" href={href(`/talk/p/${b.provider.id}`)}>{copy.cutoff}</Link> : seconds ? copy.checkout : copy.sandbox}</Notice>
            : sales.loading ? <p>{t.common.loading}</p> : <Notice>{copy.closed} <button className="underline" onClick={sales.reload}>{t.common.retry}</button></Notice>}

          <section className="glass flex flex-col gap-1.5 rounded-[20px] px-4 py-3 text-[13px] leading-6 text-muted">
            <h3 className="font-semibold text-ink">{t.book.rules}</h3>
            <p>· {t.book.rule1}</p>
            <p>· {t.book.rule2}</p>
            <p>· {t.book.rule3}</p>
            <p>· {t.book.rule4}</p>
            {disclosure?.startsWith("https://") && <a className="py-2 text-tab underline" target="_blank" rel="noopener noreferrer" href={disclosure}>{copy.disclosure} ↗</a>}
          </section>
          <label className="flex items-start gap-2 text-[14px]">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-5 accent-[var(--tab-active)]" />
            {t.book.agree}
          </label>

          {err && <Notice tone="danger">{err}</Notice>}
          <button type="button" disabled={!agree || busy || closing || !sales.data?.sales || left===null} onClick={pay} className="btn-primary w-full">
            {busy ? t.book.paying : fmt(t.book.pay, { price: yen(b.price, locale) })}
          </button>
        </>
      )}
    </div>
  );
}
