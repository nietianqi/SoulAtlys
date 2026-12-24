"use client";

import { useState } from "react";
import { Notice, SectionTitle } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { speed } from "@/i18n/speed";
import { useApi } from "@/lib/hooks";
import { errorText } from "@/lib/talk";

type Route = { route: string; count: number; p50: number; p95: number; p99: number; slowest: number };

/** 每个接口用了多久，最慢的在前面。展开才去取 */
export function SpeedDesk() {
  const { t, locale } = useI18n();
  const c = speed[locale];
  const [open, setOpen] = useState(false);
  const desk = useApi<Route[]>(open ? "/ops/speed" : null, locale);
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.title}</SectionTitle>
      <details className="glass rounded-[18px]" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer px-4 py-3 font-semibold">{c.show}</summary>
        <div className="flex flex-col gap-3 px-4 pb-4">
          <p className="text-[13px] leading-5 text-muted">{c.hint}</p>
          {desk.error && <Notice tone="danger">{errorText(t, desk.error)}</Notice>}
          {desk.data?.length === 0 && <p className="text-[14px] text-muted">{c.none}</p>}
          <ul className="flex flex-col gap-2.5">
            {desk.data?.map((r) => (
              <li key={r.route} className="text-[13px] leading-5">
                <span className="break-all font-semibold">{r.route}</span>
                <span className="block tabular-nums text-muted">
                  P50 {r.p50} · P95 {r.p95} · P99 {r.p99} · {fmt(c.slowest, { n: r.slowest })} · {fmt(c.times, { n: r.count })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
