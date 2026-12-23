"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { usePay } from "@/components/unlock/Unlock";
import { payment } from "@/i18n/payment";
import { useI18n } from "@/i18n/provider";
import { unlock } from "@/i18n/unlock";
import { api } from "@/lib/api";
import { usePrivateVisit } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { useQuery } from "@/lib/talk";
import { itemPath, type UnlockOrder } from "@/lib/unlock";

/** 单次付费的结果：确认中每几秒查一次，不让用户重复付 */
export default function UnlockPage() {
  const { ready, user } = useSession();
  const visit = usePrivateVisit();
  const query = useQuery();
  const no = query?.get("order") ?? "";
  return ready && query ? <Result key={[no, user?.id, visit].join(":")} no={no} back={query.get("back") === "1"} /> : null;
}

function Result({ no, back }: { no: string; back: boolean }) {
  const { t, href, locale } = useI18n();
  const c = unlock[locale].order;
  const buy = usePay();
  const [order, show] = useState<UnlockOrder | null>(null);
  const [failed, fail] = useState(false);
  const [error, tell] = useState<string | null>(null);
  const [busy, wait] = useState(false);
  const [tick, retry] = useState(0);

  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    let times = 0;
    async function check() {
      try {
        const o = await api<UnlockOrder>(`/unlocks/orders/${encodeURIComponent(no)}/check`, { method: "POST", locale });
        if (!live) return;
        show(o);
        fail(false);
        // 从收款页点了返回的不用一直查
        if (o.status === "WAITING" && (!back || times++ < 2)) timer = window.setTimeout(check, times > 20 ? 10000 : 3000);
      } catch {
        if (live) fail(true);
      }
    }
    void check();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [no, back, locale, tick]);

  const paid = order?.status === "PAID" && !order.refund;
  const [title, body, icon] = !order ? ["", "", "refresh" as const]
    : order.refund === "DONE" ? [c.refunded, c.refundBody, "check" as const]
    : order.refund === "PENDING" ? [c.refund, c.refundBody, "refresh" as const]
    : order.refund === "FAILED" || order.status === "REVIEW" ? [c.review, c.reviewBody, "refresh" as const]
    : paid ? [c.paid, "", "check" as const]
    : order.status === "CLOSED" ? [c.closed, c.closedBody, "close" as const]
    : back ? [c.back, c.backBody, "lock" as const]
    : [c.waiting, c.waitingBody, "refresh" as const];

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={c.title} backHref={href("/growth")} />
      {failed ? <div className="mx-5 mt-10"><Notice tone="danger">{payment[locale].unknown} <button type="button" className="underline" onClick={() => retry((n) => n + 1)}>{t.common.retry}</button></Notice></div>
        : !order ? <p className="p-8 text-center">{t.common.loading}</p>
        : <div className="flex flex-col items-center gap-4 px-6 pt-12 text-center" aria-live="polite">
            <span className={`flex size-20 items-center justify-center rounded-full ${paid ? "bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] text-[var(--on-primary)]" : "glass"}`}>
              <Icon name={icon} size={36} />
            </span>
            <h2 className="serif text-[24px] font-bold">{title}</h2>
            {body && <p className="text-[14px] leading-7 text-muted">{body}</p>}
            {error && <p role="alert" className="text-[14px] text-danger">{error}</p>}
            {order.status === "WAITING" && back && <button type="button" className="btn-primary mt-4 w-full" disabled={busy} onClick={async () => {
              wait(true);
              tell(null);
              const problem = await buy(order.item, order.target);
              if (problem) tell(problem.error);
              wait(false);
              if (problem) retry((n) => n + 1);
            }}>{c.resume}</button>}
            <Link href={href(itemPath(order.item, order.target))} className={paid ? "btn-primary mt-4 w-full" : "btn-ghost glass w-full"}>
              {paid ? c.go[order.item] : c.leave}
            </Link>
          </div>}
    </main>
  );
}
