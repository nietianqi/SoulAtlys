"use client";

import { useState } from "react";
import { fmt, useI18n } from "@/i18n/provider";
import { trendCopy } from "@/i18n/trend";
import { formatDate } from "@/lib/hooks";
import { trend, TREND_DAYS, TREND_MIN } from "@/lib/trend";
import type { QuizHistory } from "@/lib/types";

const W = 300, H = 64, PAD = 10;

/** 每一项一张小图，刻度相同。点一下看那一次的日期和数值；完整的数字在下面的“全部记录”里 */
export function Trend({ history }: { history: QuizHistory }) {
  const { locale } = useI18n();
  const c = trendCopy[locale];
  const [days, setDays] = useState<number>(0);
  const [picked, pick] = useState<number | null>(null);
  const [now] = useState(() => Date.now());
  if (history.attempts.filter((a) => a.comparable).length < TREND_MIN) return null;
  const { dates, lines, min, max } = trend(history, days, now);
  const scaled = history.kind === "SCALE";
  const n = dates.length;
  const at = picked !== null && picked < n ? picked : n - 1;
  const x = (i: number) => (n === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (n - 1));
  const y = (v: number) => H - PAD - ((v - min) / (max - min)) * (H - PAD * 2);
  const show = (v: number) => (scaled ? v.toFixed(1) : String(v));
  return (
    <section aria-labelledby="trend" className="flex flex-col gap-2.5">
      <h2 id="trend" className="text-[15px] font-semibold">{c.title}</h2>
      <div role="radiogroup" aria-labelledby="trend" className="flex gap-2">
        {TREND_DAYS.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => { setDays(d); pick(null); }}
            className={`glass min-h-11 flex-1 rounded-full px-3 text-[14px] ${days === d ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>{d ? fmt(c.days, { n: d }) : c.all}</button>
        ))}
      </div>
      <div className="glass flex flex-col gap-3 rounded-[20px] px-4 py-3">
        {n < 2 ? <p className="text-[14px] text-muted">{c.few}</p> : <>
          <p aria-live="polite" className="text-[13px] text-muted">{formatDate(dates[at], locale)} · {fmt(c.nth, { n: at + 1, all: n })}</p>
          {lines.map((l) => (
            <figure key={l.key} className="flex flex-col gap-0.5">
              <figcaption className="flex justify-between gap-3 text-[14px]"><span>{l.label}</span><b className="tabular-nums">{show(l.values[at])}</b></figcaption>
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={`${l.label}: ${l.values.map(show).join(", ")}`}
                onPointerMove={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  const px = ((e.clientX - box.left) / box.width) * W;
                  pick(Math.min(n - 1, Math.max(0, Math.round(((px - PAD) / (W - PAD * 2)) * (n - 1)))));
                }}
                onPointerDown={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  const px = ((e.clientX - box.left) / box.width) * W;
                  pick(Math.min(n - 1, Math.max(0, Math.round(((px - PAD) / (W - PAD * 2)) * (n - 1)))));
                }}>
                {scaled && <rect x={0} y={y(3.5)} width={W} height={y(2.5) - y(3.5)} rx={4} fill="var(--chip-on)" />}
                <line x1={0} x2={W} y1={H - PAD / 2} y2={H - PAD / 2} stroke="var(--line)" />
                <line x1={x(at)} x2={x(at)} y1={0} y2={H - PAD / 2} stroke="var(--soft)" strokeWidth={1} strokeDasharray="2 3" />
                <polyline points={l.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--tab-active)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {l.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === at ? 5 : 3.5} fill="var(--tab-active)" stroke="var(--bg)" strokeWidth={2} />)}
              </svg>
            </figure>
          ))}
          <p className="flex justify-between text-[12px] text-soft"><span>{formatDate(dates[0], locale)}</span><span>{formatDate(dates[n - 1], locale)}</span></p>
        </>}
      </div>
      <p className="text-[13px] leading-6 text-muted">{scaled ? c.scale : c.choice}{locale === "zh-Hans" || locale === "ja" ? "" : " "}{c.note}</p>
    </section>
  );
}
