"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { usePrivateVisit } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { payment } from "@/i18n/payment";
import { api } from "@/lib/api";
import { useQuery, type Booking } from "@/lib/talk";

/** 支付结果（PRD F09）：确认中、成功、失败、迟到退款。确认中每 3 秒查一次，不让用户重复支付 */
export default function PayResultPage() {
  const { code } = useParams<{ code: string }>();
  const {ready,user}=useSession();
  const visit=usePrivateVisit();
  return ready ? <Result key={[code,user?.id,visit].join(":")} code={code}/> : null;
}

function Result({code}:{code:string}) {
  const { t, href, locale } = useI18n();
  const copy=payment[locale];
  const back=useQuery()?.get("back")==="1";
  type Status={booking:Booking;next:string|null};
  const [response,show]=useState<Status|null>(null);
  const [error,fail]=useState(false);
  const [tick,retry]=useState(0);
  useEffect(()=>{
    let live=true;
    let timer:number|undefined;
    async function check(){
      try {
        const result=await api<Status>(`/talk/bookings/${code}/check`,{method:"POST",locale});
        if (!live) return;
        show(result);
        fail(false);
        const {booking:b}=result;
        if (!b.order?.escalated && (b.order?.status==="CONFIRMING" || b.order?.pendingRefund))
          timer=window.setTimeout(check,result.next || b.order.pendingRefund ? 8000 : 3000);
      } catch {if(live) fail(true);}
    }
    void check();
    return ()=>{live=false;window.clearTimeout(timer)};
  },[code,locale,tick]);
  const b=response?.booking;
  const resume=!error && response?.next?.startsWith("https://") ? response.next : null;
  const confirming=b?.order?.status==="CONFIRMING";
  const review=b?.order?.refundFailed || b?.order?.escalated;
  const pending=!!b?.order?.pendingRefund;
  const failed = b?.status === "LOCKED" && b.order?.status === "FAILED";
  const late = b?.status === "LOCK_EXPIRED" && (b.order?.refunded ?? 0) > 0;
  const booked = b && ["BOOKED", "IN_PROGRESS", "COMPLETED", "NO_SHOW_REVIEW"].includes(b.status);

  const [title, body, icon] = review ? [copy.review,"","refresh" as const]
    : pending ? [copy.refund, b?.status==="CANCELLED"?copy.cancelled:"","refresh" as const]
    : resume ? [back?copy.back:copy.open,copy.hint,"lock" as const]
    : b?.status==="CANCELLED" ? [copy.cancelled,"","close" as const]
    : booked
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
      {!error && !b && <p className="p-8 text-center">{t.common.loading}</p>}
      {error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{copy.unknown} <button className="underline" onClick={()=>retry(n=>n+1)}>{t.common.retry}</button></Notice>
        </div>
      )}
      {!error && b && (
        <div className="flex flex-col items-center gap-4 px-6 pt-12 text-center">
          <span
            className={`flex size-20 items-center justify-center rounded-full ${booked ? "bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] text-[var(--on-primary)]" : "glass"} ${confirming ? "animate-pulse" : ""}`}
          >
            <Icon name={icon} size={36} />
          </span>
          <h2 className="serif text-[24px] font-bold">{title}</h2>
          {body && <p className="text-[14px] leading-7 text-muted">{body}</p>}
          {resume && !review && <a className="btn-primary mt-4 w-full" href={resume}>{copy.resume}</a>}
          {(booked || review || pending || b.status==="CANCELLED") && (
            <Link href={href(`/talk/bookings/${b.code}`)} className="btn-primary mt-4 w-full">
              {t.payResult.view}
            </Link>
          )}
          {!review && !pending && (failed || b.status === "LOCKED") && (
            <Link href={href(`/talk/book/${b.code}`)} className="btn-primary mt-4 w-full">
              {t.payResult.retry}
            </Link>
          )}
          {!confirming && !review && !pending && b.status === "LOCK_EXPIRED" && (
            <Link href={href(`/talk/p/${b.provider.id}`)} className="btn-primary mt-4 w-full">
              {t.book.rePick}
            </Link>
          )}
          {!resume && !review && confirming && <p className="text-[12px] text-soft">{t.common.loading}</p>}
        </div>
      )}
    </main>
  );
}
