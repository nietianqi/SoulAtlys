"use client";

import { useState } from "react";
import type { ThemeKey } from "@/lib/types";

/** 按你在想的事看这张牌。四段文字都在网页里，只是一次显示一段 */
export function Angles({ label, items }: { label: string; items: { key: ThemeKey; name: string; lines: string[] }[] }) {
  const [on, pick] = useState<ThemeKey>(items[0].key);
  return (
    <section aria-label={label} className="glass-strong w-full rounded-[22px] px-4 py-4">
      <p className="text-center text-[13px] text-muted">{label}</p>
      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        {items.map(({ key, name }) => (
          <button key={key} type="button" aria-pressed={on === key} aria-controls={`angle-${key}`} onClick={() => pick(key)}
            className="min-h-11 rounded-2xl px-1 text-[13px] leading-tight break-keep text-muted ring-1 ring-[var(--glass-border)] aria-pressed:bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:text-tab aria-pressed:ring-tab">
            {name}
          </button>
        ))}
      </div>
      {items.map(({ key, name, lines }) => (
        <div key={key} id={`angle-${key}`} hidden={on !== key} className="px-1 pt-3.5">
          <h2 className="sr-only">{name}</h2>
          {lines.map((line) => <p key={line} className="mt-1.5 text-[16px] leading-7 first-of-type:mt-0">{line}</p>)}
        </div>
      ))}
    </section>
  );
}
