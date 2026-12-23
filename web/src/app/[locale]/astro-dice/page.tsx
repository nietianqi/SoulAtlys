"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { ResultExits } from "@/components/divination/ResultExits";
import { Halo } from "@/components/divination/fx/Halo";
import { Sparks } from "@/components/divination/fx/Sparks";
import fx from "@/components/divination/fx/fx.module.css";
import { DetailRows } from "@/components/divination/Detail";
import { notes } from "@/i18n/notes";
import { stars } from "@/i18n/stars";
import { useI18n } from "@/i18n/provider";
import { rollAstro } from "@/lib/divination";
import { sleep } from "@/lib/fresh";

const glyphs = ["☉☽☿♀♂♃♄♅♆♇☊☋", "♈♉♊♋♌♍♎♏♐♑♒♓"];
export default function AstroDice() {
  const { locale, t, href } = useI18n();
  const s = stars[locale];
  const [roll, setRoll] = useState<ReturnType<typeof rollAstro> | null>(null);
  // 骰子先滚出 next，停稳后才换成新的解读
  const [next, setNext] = useState(roll);
  const [round, setRound] = useState(0);
  const [rolling, setRolling] = useState(false);
  const reduce = useReducedMotion();
  const [b, z, h] = roll ?? [0, 0, 0];
  const names = [s.bodies[b], s.signs[z], String(h + 1)];
  const values = [s.focus[b], s.style[z], s.area[h]];
  const faces = [notes[locale].bodies[b], notes[locale].signs[z], notes[locale].houses[h]];
  const question = s.ask.replace("{area}", values[2]).replace("{focus}", values[0]).replace("{style}", values[1]);
  const symbol = (i: number, value: number) => (i < 2 ? glyphs[i][value] + "︎" : String(value + 1));
  async function cast() {
    if (rolling) return;
    const result = rollAstro();
    setNext(result);
    if (!reduce) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setRound(round + 1);
      setRolling(true);
      await sleep(1.5);
      setRolling(false);
    }
    setRoll(result);
  }
  return (
    <main className="relative min-h-dvh overflow-x-clip pb-10">
      <TopBar title={s.dice} backHref={href("/explore#tarot")} />
      <div className="flex flex-col items-center gap-5 px-4 pt-5 text-center">
        <span className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-xs text-muted">{t.common.entertainment}</span>
        <h1 className="serif text-2xl font-bold">{s.prompt}</h1>
        <p className="max-w-sm text-sm leading-6 text-muted">{s.intro}</p>
        <div className="relative isolate grid w-full grid-cols-3 gap-2 py-6" aria-live="polite" aria-busy={rolling}>
          <Halo casting={rolling} className="!w-[210px]" />
          {round > 0 && <Sparks key={round} delay={1.25} />}
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[50%] border border-line bg-[radial-gradient(ellipse,rgba(130,147,245,.24),transparent_68%)]" />
          {s.labels.map((label, i) => (
            <div key={label} className="glass relative flex min-w-0 flex-col items-center gap-2 rounded-[26px] px-1 py-5">
              <span className="text-xs text-muted">{label}</span>
              <Die key={round} index={i} still={!round || !!reduce} faces={next ? [0, 5, 7, 2, 10, 3].map((step) => symbol(i, (next[i] + step) % 12)) : Array(6).fill("✦")} />
              {roll && <span className={`flex flex-col gap-2 transition-opacity duration-300 ${rolling ? "opacity-0" : ""}`}><strong className="text-sm [overflow-wrap:anywhere]">{names[i]}</strong><span className="text-[13px] text-muted [overflow-wrap:anywhere]">{values[i]}</span></span>}
            </div>
          ))}
        </div>
        {roll ? <div className={`flex w-full flex-col items-center gap-5 transition-opacity duration-300 ${rolling ? "opacity-30" : ""}`} inert={rolling}>
          <p role="status" className="serif px-2 text-lg font-semibold leading-8">{question}</p>
          <section className="glass w-full rounded-[24px] px-5 py-4">
            <DetailRows rows={faces.map((text, i) => [s.labels[i] + " · " + names[i], text])} />
          </section>
          <ResultExits recommendation={null} journal={{ kind: "ASTRO_DICE", label: s.dice + " · " + names.join(" / "), prompt: question }}
            secondary={{ label: s.reroll, icon: "refresh", onClick: cast }} />
        </div> : <button className="btn-primary w-full" disabled={rolling} onClick={cast}>{s.roll}</button>}
      </div>
    </main>
  );
}

const sides = ["", "rotateY(180deg) ", "rotateY(90deg) ", "rotateY(-90deg) ", "rotateX(90deg) ", "rotateX(-90deg) "];

/** 立体骰子：滚几圈、弹两下，停在第一面朝前、略微侧身的角度 */
function Die({ faces, index, still }: { faces: string[]; index: number; still: boolean }) {
  const rest = { rotateX: -14, rotateY: 20, rotateZ: 0, x: 0, y: 0 };
  const transition = { duration: 1.05 + index * 0.14, ease: [0.16, 0.6, 0.3, 1] as const };
  return (
    <span aria-hidden="true" className={`${fx.die} serif mb-1 mt-2`}>
      <motion.span
        initial={still ? false : { rotateX: -914, rotateY: 740 - index * 360, rotateZ: 200, x: -70, y: -50 }}
        animate={still ? rest : { ...rest, y: [-50, 6, -34, 4, -12, 0] }}
        transition={{ ...transition, y: { ...transition, times: [0, 0.24, 0.44, 0.64, 0.82, 1], ease: "easeInOut" } }}
      >
        {sides.map((turn, i) => (
          <span key={i} className={fx.face} style={{ transform: `${turn}translateZ(28px)` }}>
            <span className={i ? "opacity-40" : ""}>{faces[i]}</span>
          </span>
        ))}
      </motion.span>
    </span>
  );
}
