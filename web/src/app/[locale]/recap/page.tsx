"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { afterPractice } from "@/i18n/afterPractice";
import { myGrowth } from "@/i18n/myGrowth";
import { fmt, useI18n } from "@/i18n/provider";
import { recapCopy } from "@/i18n/recap";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { dayLabel } from "@/lib/matter";
import { practicePath } from "@/lib/practice";
import { blank, moodCounts, RECAP_DAYS, type Recap, type RecapDay } from "@/lib/recap";
import { useSession } from "@/lib/session";
import { useQuery } from "@/lib/talk";

const STEP = { PLAN: "/plan", MOOD: "/journal/calendar", PORTRAIT: "/portrait" } as const;

/** 周回顾和月回顾：把自己的记录放在一起数一遍 */
export default function RecapPage() {
  const { t, href, locale } = useI18n();
  const c = recapCopy[locale];
  const { user, ready } = useSession();
  // 从「我的成长」点进来时已经选好了七天还是三十天
  const first = useQuery()?.get("days") === "30" ? 30 : 7;
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={href("/my-growth")} />
      <div className="flex flex-col gap-4 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.lead}</p>
        {!ready ? <p className="text-center text-muted">{t.common.loading}</p> : user ? <Report key={`${user.id}-${first}`} first={first} />
          : <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/recap")} className="btn-primary">{c.signin}</Link>}
        <Link href={href("/help")} className="min-h-11 text-center text-sm leading-[44px] text-muted">{t.common.help}</Link>
      </div>
    </main>
  );
}

function Report({ first }: { first: number }) {
  const { t, href, locale } = useI18n();
  const c = recapCopy[locale];
  const [days, pick] = useState(first);
  const { data: r, error, reload } = useApi<Recap>(`/recap?days=${days}`, locale);
  const next = r && <Link href={href(STEP[r.next])} className="btn-primary">{c.steps[r.next]}</Link>;
  return <>
    <div role="radiogroup" aria-label={c.title} className="flex gap-2">
      {RECAP_DAYS.map((n) => (
        <button key={n} type="button" role="radio" aria-checked={days === n} onClick={() => pick(n)}
          className={`glass min-h-11 flex-1 rounded-full px-4 text-[14px] ${days === n ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>{n === 7 ? c.week : c.month}</button>
      ))}
    </div>
    {error ? <button type="button" className="btn-ghost glass" onClick={reload}>{t.common.retry}</button>
      : !r ? <p className="text-center text-sm text-muted">{t.common.loading}</p>
      : blank(r) ? <section className="glass flex flex-col gap-4 rounded-[26px] p-5"><p className="text-[15px] leading-7">{c.empty}</p>{next}</section> : <>
        <Moods key={days} r={r} />
        <Did r={r} />
        {r.cards.cards > 0 && <section aria-labelledby="recap-cards" className="glass flex flex-col gap-3 rounded-[26px] p-5">
          <h2 id="recap-cards" className="serif text-lg font-semibold">{c.cards}</h2>
          <p className="text-[14px] text-muted">{fmt(c.cardsLine, { n: r.cards.cards })}</p>
          <ul className="flex flex-col gap-1.5 text-[15px]">
            {r.cards.top.slice(0, 3).map((x) => <li key={x.number} className="flex justify-between gap-3"><span>{x.name} · {x.keyword}</span><span className="shrink-0 text-muted">{fmt(c.times, { n: x.times })}</span></li>)}
          </ul>
          <Link href={href("/tarot/spread/history")} className="flex min-h-11 items-center gap-1 text-[14px] text-tab">{c.more}<Icon name="chevronRight" size={15} /></Link>
        </section>}
        <section aria-labelledby="recap-next" className="flex flex-col gap-2.5">
          <h2 id="recap-next" className="px-1 text-[15px] font-semibold">{c.next}</h2>
          {next}
        </section>
        <p className="px-1 text-[13px] leading-6 text-muted">{c.note}</p>
      </>}
  </>;
}

/** 每天一根柱子，越高越愉快；没记的那天只有一个小点。下面的圆点是做了练习的日子 */
function Moods({ r }: { r: Recap }) {
  const { t, href, locale } = useI18n();
  const c = recapCopy[locale];
  const [at, pick] = useState(r.days.length - 1);
  const day: RecapDay = r.days[at];
  const counts = moodCounts(r.days);
  const level = (mood: number) => t.mood.levels[mood].replace(/\u200b/g, "");
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    pick(Math.min(r.days.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * r.days.length))));
  };
  return (
    <section aria-labelledby="recap-mood" className="glass flex flex-col gap-3 rounded-[26px] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="recap-mood" className="serif text-lg font-semibold">{c.mood}</h2>
        <span className="text-[13px] text-muted">{fmt(c.recorded, { n: r.recorded, all: r.days.length })}</span>
      </div>
      {r.recorded === 0 && r.practised === 0 ? <p className="text-[14px] text-muted">{c.moodNone}</p> : <>
        <p aria-live="polite" className="text-[14px]">{dayLabel(day.date, locale)} · {day.mood === null ? c.missing : level(day.mood)}{day.practice && ` · ${c.practice}`}</p>
        <div role="img" aria-label={counts.map((x) => `${level(x.mood)} ${fmt(c.days, { n: x.n })}`).join(", ") || c.moodNone}
          onPointerMove={point} onPointerDown={point} className="flex h-28 touch-pan-y items-end gap-[2px]">
          {r.days.map((d, i) => (
            <span key={d.date} className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-md ${i === at ? "bg-[var(--chip-on)]" : ""}`}>
              {d.mood === null ? <i className="size-1 rounded-full bg-[var(--soft)] opacity-60" />
                : <i className="w-full max-w-5 rounded-t-[4px] bg-[var(--tab-active)]" style={{ height: `${(d.mood + 1) * 16}%` }} />}
              <i className={`mb-1 size-1.5 rounded-full ${d.practice ? "bg-[var(--accent)]" : ""}`} />
            </span>
          ))}
        </div>
        <p aria-hidden className="flex justify-between text-[12px] text-soft"><span>{dayLabel(r.days[0].date, locale)}</span><span>{dayLabel(r.days[r.days.length - 1].date, locale)}</span></p>
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
          {counts.map((x) => <div key={x.mood} className="flex gap-1.5"><dt>{level(x.mood)}</dt><dd className="text-muted">{fmt(c.days, { n: x.n })}</dd></div>)}
        </dl>
        {r.practised > 0 && <p className="text-[13px] leading-6 text-muted">{c.practiceKey}{locale === "zh-Hans" ? "。" : locale === "ja" ? "。" : ". "}{c.practiceNote}</p>}
      </>}
      <Link href={href("/journal/calendar")} className="flex min-h-11 items-center gap-1 text-[14px] text-tab">{t.mood.title}<Icon name="chevronRight" size={15} /></Link>
    </section>
  );
}

function Did({ r }: { r: Recap }) {
  const { href, locale } = useI18n();
  const c = recapCopy[locale];
  const rows = ([[c.notes, r.notes], [c.practised, r.practised], [c.skipped, r.skipped], [c.asked, r.asked], [c.answered, r.answered]] as const).filter(([, n]) => n > 0);
  const words = afterPractice[locale];
  const exercises = r.exercises.flatMap((x) => { const path = practicePath(x); return path ? [{ ...x, path }] : []; });
  if (rows.length === 0 && r.quizzes.length === 0 && exercises.length === 0) return null;
  return (
    <section aria-labelledby="recap-did" className="glass flex flex-col gap-3 rounded-[26px] p-5">
      <h2 id="recap-did" className="serif text-lg font-semibold">{c.did}</h2>
      {rows.length > 0 && <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[15px]">
        {rows.map(([name, n]) => <div key={name} className="contents"><dt>{name}</dt><dd className="text-right font-semibold tabular-nums">{n}</dd></div>)}
      </dl>}
      {exercises.length > 0 && <>
        <h3 className="text-[13px] text-accent">{myGrowth[locale].exercises}</h3>
        <ul className="flex flex-col">
          {exercises.map((x) => <li key={x.path}>
            <Link href={href(x.path)} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-1 text-[15px]"><span>{words.names[x.path]}</span><span className="text-[13px] text-muted">{fmt(x.better ? words.tallyBetter : words.tally, { n: x.times, m: x.better })}</span></Link>
          </li>)}
        </ul>
      </>}
      {r.quizzes.length > 0 && <>
        <h3 className="text-[13px] text-accent">{c.quizzes}</h3>
        <ul className="flex flex-col">
          {r.quizzes.slice(0, 8).map((q) => <li key={q.slug + q.at}>
            <Link href={href(`/quiz/${q.slug}/history`)} className="flex min-h-11 items-center justify-between gap-3 text-[15px]"><span>{q.title}</span><span className="shrink-0 text-[13px] text-muted">{formatDate(q.at, locale)}</span></Link>
          </li>)}
        </ul>
      </>}
    </section>
  );
}
