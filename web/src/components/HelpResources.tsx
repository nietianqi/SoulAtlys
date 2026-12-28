"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { help } from "@/i18n/help";
import { fmt, useI18n } from "@/i18n/provider";
import { dial, FINDER, guessRegion, HELP, HELP_CHECKED, REGIONS, type Region } from "@/lib/help";
import { useBrowserValue } from "@/lib/hooks";
import { dayLabel } from "@/lib/matter";

/** 求助资源：先是急救和报警，再是可以倾诉的热线。号码和来源在 lib/help.ts，按所在的国家和地区显示 */
export function HelpResources({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useI18n();
  const c = help[locale];
  const guess = useBrowserValue(() => guessRegion(Intl.DateTimeFormat().resolvedOptions().timeZone, locale)) as Region | undefined;
  const [picked, pick] = useState<Region | null>(null);
  const region = picked ?? guess ?? guessRegion(undefined, locale);
  const { emergency, lines } = HELP[region];
  return (
    <section aria-label={t.help.title} className="flex flex-col gap-3">
      <label className="flex items-center justify-between gap-3 text-[14px] text-muted">
        <span className="shrink-0">{c.region}</span>
        <select value={region} onChange={(e) => pick(e.target.value as Region)} className="field !w-auto min-w-0 !py-2 font-semibold">
          {REGIONS.map((r) => <option key={r} value={r}>{c.regions[r]}</option>)}
        </select>
      </label>
      <p className="text-[15px] leading-7">{c.lead}</p>
      <div className="flex gap-2.5">
        {emergency.map(({ tel, for: kind }) => (
          <a key={tel} href={dial(tel)} className="glass-strong flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-2 text-base font-semibold text-danger">
            <span className="text-[20px] tabular-nums">{tel}</span>{c.emergency[kind]}
          </a>
        ))}
      </div>
      {region === "OTHER" && <p className="text-[14px] leading-6 text-muted">{c.local}</p>}
      {!compact && lines.length > 0 && <h2 className="mt-2 text-[15px] font-semibold">{c.hotlines}</h2>}
      <ul className="flex flex-col gap-2">
        {lines.map(({ id, tel, site, always }) => {
          const [name, note] = c.lines[id];
          return (
            <li key={id} className="glass flex flex-col rounded-2xl px-4 pb-1.5 pt-3">
              <span className="text-[15px] font-semibold leading-6">{name}</span>
              <span className="text-[14px] leading-6 text-muted [&:lang(ko)]:break-keep">{note}</span>
              <span className="flex flex-wrap items-center gap-x-4 text-[14px]">
                <a href={dial(tel)} className="flex min-h-11 items-center gap-1.5 text-[17px] font-semibold tabular-nums text-tab"><Icon name="lifebuoy" size={17} />{tel}</a>
                {always && <span className="text-muted">{c.always}</span>}
                {site && <a href={site} target="_blank" rel="noreferrer" className="ml-auto flex min-h-11 min-w-11 items-center justify-end text-tab underline">{c.site}</a>}
              </span>
            </li>
          );
        })}
        <li>
          <a href={FINDER} target="_blank" rel="noreferrer" className="glass flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2.5">
            <Icon name="globe" size={18} className="shrink-0 text-accent" />
            <span className="flex min-w-0 flex-1 flex-col"><span className="text-[15px] font-semibold">{c.finder[0]}</span><span className="text-[13px] leading-5 text-muted">{c.finder[1]}</span></span>
            <Icon name="chevronRight" size={16} className="shrink-0 text-soft" />
          </a>
        </li>
      </ul>
      <p className="text-xs leading-5 text-soft">{fmt(c.note, { date: dayLabel(HELP_CHECKED, locale, true) })}</p>
    </section>
  );
}
