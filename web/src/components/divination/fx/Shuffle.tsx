"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { TarotCardBack } from "@/components/tarot/TarotCardFace";
import fx from "./fx.module.css";
import { Halo } from "./Halo";
import { Sparks } from "./Sparks";

const cards = [-3, -2, -1, 0, 1, 2, 3];
/** 洗一轮牌的秒数。抽牌至少等一轮，接口慢时接着洗 */
export const SHUFFLE = 1.6;

/** 一叠牌：平时微微展开，active 时开扇、对切、收拢 */
export function Shuffle({ back, width, height, active }: { back: ReactNode; width: number; height: number; active: boolean }) {
  const reduce = useReducedMotion();
  const move = active && !reduce;
  return (
    <div aria-hidden="true" className="relative isolate mx-auto" style={{ width, height }}>
      <Halo casting />
      {cards.map((c, i) => {
        const side = i % 2 ? 1 : -1;
        return (
          <motion.div
            key={c}
            className="absolute inset-0"
            style={{ originY: 1 }}
            initial={{ x: 0, y: 0, rotate: 0 }}
            animate={
              move
                ? {
                    x: [c * 9, c * 24, 0, side * width * 0.56, 0, c * 9],
                    y: [Math.abs(c) * 2, Math.abs(c) * 4 - 12, 0, -10, 0, Math.abs(c) * 2],
                    rotate: [c * 5, c * 11, 0, side * 9, 0, c * 5],
                  }
                : { x: c * 9, y: Math.abs(c) * 2, rotate: c * 5 }
            }
            transition={move ? { duration: SHUFFLE, times: [0, 0.24, 0.44, 0.62, 0.8, 1], ease: "easeInOut", repeat: Infinity } : { duration: 0.5 }}
          >
            {back}
          </motion.div>
        );
      })}
      {move && <Sparks gather />}
    </div>
  );
}

/** 抽塔罗时盖住整页的洗牌画面 */
export function Ritual({ label }: { label: string }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className={`${fx.sky} flex flex-col items-center justify-center gap-24 text-white`}>
      <Shuffle back={<TarotCardBack width={124} />} width={124} height={198} active />
      <p role="status" className="serif text-lg tracking-[.2em]">{label}</p>
    </motion.div>
  );
}

/** 洗牌画面退场，露出下面的页面 */
export function Curtain() {
  return <span aria-hidden="true" className={`${fx.sky} ${fx.curtain}`} />;
}
