"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { FILTERS, type PracticeFilter, type PracticeText, type practiceSummary } from "@/lib/practice";
import { PRACTICE_ICONS } from "./icons";

type Props = {
  locale: string;
  labels: PracticeText["catalog"]["filters"];
  items: ReturnType<typeof practiceSummary>;
};

export function Directory({ locale, labels, items }: Props) {
  const [filter, select] = useState<PracticeFilter>("all");
  return (
    <div className="grid gap-3">
      <div role="group" aria-label={labels[0]} className="glass grid grid-cols-3 rounded-[22px] p-1">
        {FILTERS.map((key, i) => (
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => select(key)}
            className={`min-h-11 rounded-[18px] px-1 text-[14px] leading-5 [text-wrap:balance] [&:lang(ko)]:break-keep ${filter === key ? "glass-strong font-semibold text-tab" : "text-muted"}`}>
            {labels[i]}
          </button>
        ))}
      </div>
      <ul className="grid gap-2.5 lg:grid-cols-2">
        {items.filter(item => filter === "all" || item[filter]).map(({ path, name, when, timing }) => (
          <li className="min-w-0" key={path}>
            <Link href={`/${locale}${path}`} className="glass flex h-full min-h-20 items-center gap-3 rounded-[22px] px-4 py-3">
              <Icon name={PRACTICE_ICONS[path]} size={22} className="shrink-0 text-accent" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[15px] font-semibold leading-6 text-balance [&:lang(ko)]:break-keep">{when}</span>
                <span className="text-[13px] leading-5 text-muted">{name} · <span className="inline-block font-medium whitespace-nowrap text-tab tabular-nums">{timing}</span></span>
              </span>
              <Icon name="chevronRight" size={17} className="shrink-0 text-soft" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
