"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { fmt, useI18n } from "@/i18n/provider";
import { unlock } from "@/i18n/unlock";
import { api } from "@/lib/api";
import { formatDate, useApi } from "@/lib/hooks";
import { unlockError, type UnlockOrder } from "@/lib/unlock";
import { price } from "./Unlock";

/** 不订阅也能用的三处入口，以及自己的单次购买。没用过的 7 天内可以自己退款 */
export function Purchases({ user }: { user: boolean }) {
  const { t, href, locale } = useI18n();
  const u = unlock[locale];
  const orders = useApi<UnlockOrder[]>(user ? "/unlocks/orders" : null, locale);
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);

  const refund = async (o: UnlockOrder) => {
    if (busy || !window.confirm(fmt(u.mine.ask, { price: price(o.amount, locale) }))) return;
    wait(true);
    fail(null);
    try {
      await api(`/unlocks/orders/${o.orderNo}/refund`, { method: "POST", locale });
    } catch (e) {
      fail(unlockError(u, t.common.error, e));
    } finally {
      wait(false);
      orders.reload();
    }
  };

  return (
    <section aria-labelledby="single" className="glass mt-4 flex flex-col gap-3 rounded-3xl p-5">
      <h2 id="single" className="serif text-xl">{u.mine.title}</h2>
      <p className="text-sm leading-6 text-muted">{u.mine.lead}</p>
      <nav aria-labelledby="single" className="flex flex-col divide-y divide-line">
        {([["SPREAD", "/tarot/spread"], ["READING", "/tarot/daily"], ["REPORT", "/explore#assess"]] as const).map(([item, path]) => (
          <Link key={item} href={href(path)} className="flex min-h-12 items-center justify-between text-[15px]">
            {u.name[item]}<Icon name="chevronRight" size={16} />
          </Link>
        ))}
      </nav>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {orders.error ? <button type="button" className="btn-ghost glass" onClick={orders.reload}>{t.common.retry}</button>
        : user && orders.data && (orders.data.length === 0 ? <p className="text-sm text-muted">{u.mine.empty}</p> :
          <ul className="flex flex-col gap-2">
            {orders.data.map((o) => (
              <li key={o.orderNo} className="glass-strong flex flex-wrap items-center justify-between gap-x-3 rounded-2xl px-4 py-3 text-sm">
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px]">{u.name[o.item]} · {price(o.amount, locale)}</span>
                  <span className="text-[13px] text-muted">{formatDate(o.paidAt ?? o.createdAt, locale)} · {u.mine.state[o.refund ?? (o.status === "REVIEW" ? "REVIEW" : "PAID")]}</span>
                </span>
                {o.refundable && <button type="button" name="refund" disabled={busy} className="min-h-11 text-tab" onClick={() => refund(o)}>{u.mine.refund}</button>}
              </li>
            ))}
          </ul>)}
    </section>
  );
}
