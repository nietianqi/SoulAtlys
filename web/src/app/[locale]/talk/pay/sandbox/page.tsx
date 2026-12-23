"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useBrowserValue } from "@/lib/hooks";
import { errorText, useQuery } from "@/lib/talk";
import { isUnlockOrder } from "@/lib/unlock";

/** 开发环境的模拟支付页（server 开启 app.mock-payments 时才有）。真实渠道接入后由渠道页面代替 */
export default function SandboxPayPage() {
  const { t, href } = useI18n();
  const router = useRouter();
  const query = useQuery();
  const code = useBrowserValue(() => scratch.get<string>("payingCode"));
  const order = query?.get("order") ?? null;
  const single = isUnlockOrder(order);
  const [err, setErr] = useState<string | null>(null);

  const finish = async (result: "SUCCEEDED" | "FAILED" | null) => {
    setErr(null);
    try {
      if (order && result) await api(`/dev/${single ? "unlocks" : "payments"}/${order}/notify`, { method: "POST", body: { result } });
      router.replace(href(single ? `/unlock?order=${order}` : code ? `/talk/bookings/${code}/result` : "/bookings"));
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.book.sandbox} />
      <div className="flex flex-col gap-4 px-5">
        <Notice tone="accent">{t.book.sandboxLead}</Notice>
        {order && <p className="text-center text-[13px] text-muted">{fmt(t.book.order, { no: order })}</p>}
        {err && <Notice tone="danger">{err}</Notice>}
        <button type="button" disabled={!order} onClick={() => finish("SUCCEEDED")} className="btn-primary w-full">
          {t.book.succeed}
        </button>
        <button type="button" disabled={!order} onClick={() => finish("FAILED")} className="btn-ghost glass w-full">
          {t.book.fail}
        </button>
        <button type="button" disabled={!order} onClick={() => finish(null)} className="btn-ghost w-full text-muted">
          {t.book.noCallback}
        </button>
      </div>
    </main>
  );
}
