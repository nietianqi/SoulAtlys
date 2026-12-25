"use client";

import { useState } from "react";
import { Notice, SectionTitle } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { visits } from "@/i18n/visits";
import { useApi } from "@/lib/hooks";
import { errorText } from "@/lib/talk";

type Sums = { lang: string; visits: number; uses: number; joins: number };
type Summary = { days: number; sources: (Sums & { source: string })[]; pages: (Sums & { page: string })[] };

const ENGINES: Record<string, string> = { GOOGLE: "Google", BING: "Bing", YAHOO: "Yahoo", BAIDU: "Baidu", NAVER: "Naver" };

/** 从哪里来的人用了工具、注册了多少，只有总数。展开才去取 */
export function VisitDesk() {
  const { t, locale } = useI18n();
  const c = visits[locale];
  const [open, setOpen] = useState(false);
  const desk = useApi<Summary>(open ? "/ops/visits" : null, locale);
  const list = (title: string, rows: (Sums & { name: string })[]) => (
    <div className="flex flex-col gap-2">
      <h3 className="text-[14px] font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={`${r.lang} ${r.name}`} className="text-[13px] leading-5">
            <span className="break-all font-semibold">{r.name}</span> <span className="text-muted">{r.lang}</span>
            <span className="block tabular-nums text-muted">{fmt(c.numbers, { a: r.visits, b: r.uses, c: r.joins })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.title}</SectionTitle>
      <details className="glass rounded-[18px]" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer px-4 py-3 font-semibold">{c.show}</summary>
        <div className="flex flex-col gap-4 px-4 pb-4">
          <p className="text-[13px] leading-5 text-muted">{c.hint}</p>
          {desk.error && <Notice tone="danger">{errorText(t, desk.error)}</Notice>}
          {desk.data?.sources.length === 0 && <p className="text-[14px] text-muted">{c.none}</p>}
          {!!desk.data?.sources.length && list(c.sources, desk.data.sources.map((r) => ({ ...r, name: ENGINES[r.source] ?? c.names[r.source as keyof typeof c.names] ?? r.source })))}
          {!!desk.data?.pages.length && list(c.pages, desk.data.pages.map((r) => ({ ...r, name: r.page })))}
        </div>
      </details>
    </section>
  );
}
