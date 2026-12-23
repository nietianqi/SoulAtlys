"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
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
  return (
    <div className="relative isolate" style={{ perspective: 900 }}>
      <motion.div
        initial={false}
        animate={play && open ? { y: [0, -16, 0], scale: [1, 1.09, 1] } : { y: 0, scale: 1 }}
        transition={{ duration: 0.85, delay, ease: "easeInOut" }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <motion.div
          initial={play ? { rotateY: 180 } : false}
          animate={{ rotateY: open ? 0 : 180 }}
          transition={{ duration: play ? 0.85 : 0, delay: play ? delay : 0, ease: [0.45, 0.05, 0.2, 1] }}
          style={{ transformStyle: "preserve-3d" }}
        >
          <div className={`${fx.side} relative`} style={{ visibility: open ? undefined : "hidden" }}>
            {open ? front : back}
            {play && open && <span className={fx.shine} />}
          </div>
          <div aria-hidden="true" className={`${fx.side} ${fx.back}`}>{back}</div>
        </motion.div>
      </motion.div>
      {play && open && <Sparks delay={delay + 0.4} className={sparks} />}
    </div>
  );
}
