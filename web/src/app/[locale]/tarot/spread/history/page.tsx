"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { TarotCardFace } from "@/components/tarot/TarotCardFace";
import { discovery } from "@/i18n/discovery";
import { spreads } from "@/i18n/spreads";
import { stars } from "@/i18n/stars";
import { fmt, useI18n } from "@/i18n/provider";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { SPANS, type PastSpread, type SpreadArchive } from "@/lib/spread";
import type { ThemeKey } from "@/lib/types";

export default function SpreadHistoryPage() {
  const { t, href, locale } = useI18n();
  const c = spreads[locale];
  const { user, ready } = useSession();
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.archive} backHref={href("/tarot/spread")} />
      <div className="flex flex-col gap-4 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.archiveLead}</p>
        {!ready ? <p className="text-center text-muted">{t.common.loading}</p> : user ? <Archive key={user.id} />
          : <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/tarot/spread/history")} className="btn-primary">{c.signin}</Link>}
      </div>
    </main>
  );
}

/** 一行名称、长短和数量。长短按最多的一项算 */
function Bars({ title, rows }: { title: string; rows: [name: string, n: number][] }) {
  const most = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[13px] text-accent">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-sm">
        {rows.map(([name, n]) => (
          <div key={name} className="contents">
            <dt>{name}</dt>
            <dd aria-hidden className="h-2 overflow-hidden rounded-full bg-[var(--chip-on)]"><span className="block h-full rounded-full bg-[var(--tab-active)]" style={{ width: `${(n / most) * 100}%` }} /></dd>
            <dd className="text-right text-muted">{n}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Archive() {
  const { t, href, locale } = useI18n();
  const c = spreads[locale];
  const [days, pick] = useState<number>(30);
  const stats = useApi<SpreadArchive>(`/tarot/archive?days=${days}`, locale);
  const list = useApi<PastSpread[]>("/tarot/draws", locale);
  const a = stats.data;
  const suits = ["MAJOR", "WANDS", "CUPS", "SWORDS", "PENTACLES"];
  const topics = ["DAILY", "LOVE", "PEOPLE", "WORK", "SELF"];
  return <>
    <section className="glass flex flex-col gap-4 rounded-[26px] p-5">
      <div role="radiogroup" aria-label={c.archive} className="flex flex-wrap gap-2">
        {SPANS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={days === n} onClick={() => pick(n)}
            className={`glass min-h-11 rounded-full px-4 text-[14px] ${days === n ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>
            {n === 365 ? c.year : fmt(c.days, { n })}
          </button>
        ))}
      </div>
      {stats.error ? <button type="button" className="btn-ghost glass" onClick={stats.reload}>{t.common.retry}</button> : !a ? <p className="text-sm text-muted">{t.common.loading}</p> : <>
        <p className="serif text-lg">{fmt(c.total, { n: a.cards })}</p>
        {a.cards > 0 && <>
          <div className="flex flex-col gap-2">
            <h3 className="text-[13px] text-accent">{c.top}</h3>
            {a.top.length === 0 ? <p className="text-sm leading-6 text-muted">{c.topNone}</p> : <ul className="flex flex-col gap-2">
              {a.top.map((x) => <li key={x.number} className="flex items-center gap-3 text-sm">
                <TarotCardFace card={{ number: x.number, roman: "", name: x.name, nameEn: "" }} width={34} />
                <span className="flex-1"><b>{x.name}</b> · {x.keyword}</span>
                <span className="text-muted">× {x.times}</span>
              </li>)}
            </ul>}
          </div>
          <Bars title={c.suits} rows={suits.map((s, i) => [discovery[locale].themes[i + 1], a.suits[s] ?? 0])} />
          <Bars title={c.topics} rows={topics.map((k) => [k === "DAILY" ? c.everyday : t.themes[k as ThemeKey], a.topics[k] ?? 0])} />
        </>}
      </>}
    </section>
    <section aria-labelledby="past" className="flex flex-col gap-2.5">
      <h2 id="past" className="serif px-1 text-lg font-semibold">{c.past}</h2>
      {list.error && <button type="button" className="btn-ghost glass" onClick={list.reload}>{t.common.retry}</button>}
      {list.data?.length === 0 && <p className="px-1 text-sm leading-6 text-muted">{c.pastEmpty}</p>}
      {list.data?.map((p) => (
        <Link key={p.id} href={href(`/tarot/spread/history/${p.id}`)} className="glass flex items-center gap-3 rounded-[22px] px-4 py-3">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="text-[16px]">{p.title}</b>
            {p.question && <span className="truncate text-[14px]">{p.question}</span>}
            <span className="line-clamp-2 text-[13px] leading-5 text-muted">{formatDate(p.createdAt, locale)} · {p.cards.map((x) => x.name).join(" · ")}</span>
          </span>
          <Icon name="chevronRight" size={18} className="shrink-0" />
        </Link>
      ))}
    </section>
    <Link href={href("/tarot/calendar")} className="btn-ghost glass">{stars[locale].calendar}</Link>
  </>;
}
