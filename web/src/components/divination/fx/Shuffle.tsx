"use client";

import type { CSSProperties, ReactNode } from "react";
import { TarotCardBack } from "@/components/tarot/TarotCardFace";
import { useReducedMotion } from "@/lib/reducedMotion";
import fx from "./fx.module.css";
import { Halo } from "./Halo";
import { Sparks } from "./Sparks";

const cards = [-3, -2, -1, 0, 1, 2, 3];
/** 洗一轮牌的秒数，和 fx.module.css 里的 riffle 一致。抽牌至少等一轮，接口慢时接着洗 */
export const SHUFFLE = 1.6;

/** 一叠牌：平时微微展开，active 时开扇、对切、收拢 */
export function Shuffle({ back, width, height, active }: { back: ReactNode; width: number; height: number; active: boolean }) {
  const reduce = useReducedMotion();
  const move = active && !reduce;
  return (
    <div aria-hidden="true" className={`relative isolate mx-auto ${move ? fx.riffle : ""}`} style={{ width, height, "--w": `${width}px` } as CSSProperties}>
      <Halo casting />
      {cards.map((c, i) => (
        <div key={c} className={fx.sheet} style={{ "--c": c, "--a": Math.abs(c), "--s": i % 2 ? 1 : -1 } as CSSProperties}>
          {back}
        </div>
      ))}
      {move && <Sparks gather />}
    </div>
  );
}

/** 抽塔罗时盖住整页的洗牌画面 */
export function Ritual({ label }: { label: string }) {
  return (
    <div className={`${fx.sky} ${fx.fade} flex flex-col items-center justify-center gap-24 text-white`}>
      <Shuffle back={<TarotCardBack width={124} />} width={124} height={198} active />
      <p role="status" className="serif text-lg tracking-[.2em]">{label}</p>
    </div>
  );
}

/** 洗牌画面退场，露出下面的页面 */
export function Curtain() {
  return <span aria-hidden="true" className={`${fx.sky} ${fx.curtain}`} />;
}
