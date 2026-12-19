"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";
import { errorText, type Booking } from "@/lib/talk";

/** 支付结果（PRD F09）：确认中、成功、失败、迟到退款。确认中每 3 秒查一次，不让用户重复支付 */
export default function PayResultPage() {
  const { code } = useParams<{ code: string }>();
  const { t, href, locale } = useI18n();
  const { data: b, error, reload } = useApi<Booking>(`/talk/bookings/${code}`, locale);

  const confirming = b?.status === "CONFIRMING";
  useEffect(() => {
    if (!confirming) return;
    const id = window.setInterval(reload, 3000);
    return () => window.clearInterval(id);
  }, [confirming, reload]);

  const failed = b?.status === "LOCKED" && b.order?.status === "FAILED";
  const late = b?.status === "LOCK_EXPIRED" && (b.order?.refunded ?? 0) > 0;
  const booked = b && ["BOOKED", "IN_PROGRESS", "COMPLETED", "NO_SHOW_REVIEW"].includes(b.status);

  const [title, body, icon] = booked
    ? [t.payResult.booked, t.payResult.bookedBody, "check" as const]
    : confirming
      ? [t.payResult.confirming, t.payResult.confirmingBody, "refresh" as const]
      : failed
        ? [t.payResult.failed, t.payResult.failedBody, "close" as const]
        : late
          ? [t.payResult.late, t.payResult.lateBody, "refresh" as const]
          : b?.status === "LOCKED"
            ? [t.book.title, "", "lock" as const]
            : [t.book.lockExpired, "", "close" as const];

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.book.title} backHref={href("/bookings")} />
      {error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{errorText(t, error)}</Notice>
        </div>
      )}
      {b && (
        <div className="flex flex-col items-center gap-4 px-6 pt-12 text-center">
          <span
            className={`flex size-20 items-center justify-center rounded-full ${booked ? "bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] text-[var(--on-primary)]" : "glass"} ${confirming ? "animate-pulse" : ""}`}
          >
            <Icon name={icon} size={36} />
          </span>
          <h2 className="serif text-[24px] font-bold">{title}</h2>
          {body && <p className="text-[14px] leading-7 text-muted">{body}</p>}
          {booked && (
            <Link href={href(`/talk/bookings/${b.code}`)} className="btn-primary mt-4 w-full">
              {t.payResult.view}
            </Link>
          )}
          {(failed || b.status === "LOCKED") && (
            <Link href={href(`/talk/book/${b.code}`)} className="btn-primary mt-4 w-full">
              {t.payResult.retry}
            </Link>
          )}
          {b.status === "LOCK_EXPIRED" && (
            <Link href={href(`/talk/p/${b.provider.id}`)} className="btn-primary mt-4 w-full">
              {t.book.rePick}
            </Link>
          )}
          {confirming && <p className="text-[12px] text-soft">{t.common.loading}</p>}
        </div>
      )}
    </main>
  );
}
