"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/reducedMotion";
import fx from "./fx.module.css";
import { Halo } from "./Halo";
import { Sparks } from "./Sparks";

/** 结果页顶部的圆徽：带星盘光环弹出来，再迸出星屑 */
export function Orb({ children, className }: { children: ReactNode; className: string }) {
  return (
    <div className="relative isolate my-11">
      <Halo className="!w-[200px]" />
      <span
        className={`${fx.pop} serif flex items-center justify-center rounded-full bg-[linear-gradient(160deg,var(--hero-from),var(--hero-to))] text-[52px] text-[#f3dfaa] shadow-[0_14px_36px_rgba(40,50,120,0.3)] ring-2 ring-[#d9b878]/60 ${className}`}
      >
        {children}
      </span>
      <Sparks delay={0.35} />
    </div>
  );
}

/** 数字先快速跳动，再停在结果上；读屏只读结果 */
export function RollingNumber({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, show] = useState<number | null>(null);
  useEffect(() => {
    if (reduce) return;
    let left = 11;
    const timer = window.setInterval(() => {
      show(left > 0 ? 1 + ((value + left * 4) % 9) : null);
      if (left-- <= 0) window.clearInterval(timer);
    }, 65);
    return () => window.clearInterval(timer);
  }, [value, reduce]);
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{shown ?? value}</span>
    </>
  );
}
