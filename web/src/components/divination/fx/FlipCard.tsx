"use client";

import type { CSSProperties, ReactNode } from "react";
import { useReducedMotion } from "@/lib/reducedMotion";
import fx from "./fx.module.css";
import { Sparks } from "./Sparks";

/**
 * 立体翻牌：牌背抬起、转正，牌面扫过一道光，同时迸出星屑。
 * open 之前不渲染牌面，读屏也读不到。live=false 用于再次查看，直接显示牌面。
 */
export function FlipCard({
  front,
  back,
  open,
  live = true,
  delay = 0,
  sparks = "",
}: {
  front: ReactNode;
  back: ReactNode;
  open: boolean;
  live?: boolean;
  delay?: number;
  sparks?: string;
}) {
  const reduce = useReducedMotion();
  const play = live && !reduce;
  const late: CSSProperties | undefined = delay ? { animationDelay: `${delay}s` } : undefined;
  return (
    <div className="relative isolate" style={{ perspective: 900 }}>
      <div className={`${fx.solid} ${play && open ? fx.hop : ""}`} style={late}>
        <div className={`${fx.solid} ${open ? "" : fx.down} ${play ? (open ? fx.flip : fx.close) : ""}`} style={late}>
          <div className={`${fx.side} relative`} style={{ visibility: open ? undefined : "hidden" }}>
            {open ? front : back}
            {play && open && <span className={fx.shine} />}
          </div>
          <div aria-hidden="true" className={`${fx.side} ${fx.back}`}>{back}</div>
        </div>
      </div>
      {play && open && <Sparks delay={delay + 0.4} className={sparks} />}
    </div>
  );
}
