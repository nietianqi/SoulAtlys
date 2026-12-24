"use client";

import { useState } from "react";
import { Fill, When } from "@/components/sky/When";

/** 查某一年太阳进入和离开这个星座的准确时间。天文计算的代码点了按钮才下载 */
export function CuspLookup({ sign, words }: { sign: number; words: { year: string; go: string; range: string; bad: string } }) {
  const [year, setYear] = useState("");
  const [stays, setStays] = useState<{ start: number; end: number }[] | "bad" | null>(null);

  const look = async () => {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1900 || y > 2100) return setStays("bad");
    const { sunStay } = await import("@/lib/sky");
    // 摩羯座跨年：同一年出生的人，年初的属于前一年开始的那次，年底的属于这一年开始的
    setStays(sign === 9 ? [sunStay(sign, y - 1), sunStay(sign, y)] : [sunStay(sign, y)]);
  };

  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        void look();
      }}
    >
      <div className="flex items-end gap-2.5">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-muted">
          {words.year}
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setStays(null);
            }}
            className="field min-h-12 w-full rounded-2xl"
          />
        </label>
        <button type="submit" disabled={!year} className="btn-ghost glass shrink-0">{words.go}</button>
      </div>
      <div aria-live="polite" className="text-[15px] leading-7">
        {stays === "bad" && <p className="text-[13px] text-danger">{words.bad}</p>}
        {Array.isArray(stays) && stays.map((s) => (
          <p key={s.start}><Fill text={words.range} with={{ from: <When at={s.start} as="full" />, to: <When at={s.end} as="full" /> }} /></p>
        ))}
      </div>
    </form>
  );
}
