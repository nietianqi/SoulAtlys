"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { DetailRows, Keywords } from "@/components/divination/Detail";
import { FlipCard } from "@/components/divination/fx/FlipCard";
import { Sparks } from "@/components/divination/fx/Sparks";
import fx from "@/components/divination/fx/fx.module.css";
import { TarotCardBack, TarotCardFace } from "@/components/tarot/TarotCardFace";
import { spreads } from "@/i18n/spreads";
import { fmt, useI18n } from "@/i18n/provider";
import type { SpreadPlace, SpreadView } from "@/lib/spread";

/** 逆位的牌倒过来放 */
function Face({ place, width }: { place: SpreadPlace; width: number }) {
  return <span className={place.reversed ? "block rotate-180" : "block"}><TarotCardFace card={place.card} width={width} /></span>;
}

/**
 * 一副牌：按顺序翻开，看每个位置，全部翻开后再连起来看。
 * dealt 为 true 是刚抽到，带发牌动画；shown 为 true 时直接全部翻开（回看以前的）。
 */
export function SpreadBoard({ view, dealt = false, shown = false, busy = false, children }: {
  view: SpreadView; dealt?: boolean; shown?: boolean; busy?: boolean;
  /** 全部翻开后显示在最后的内容 */
  children?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const c = spreads[locale];
  const reduce = useReducedMotion();
  const n = view.places.length;
  const [open, reveal] = useState(shown ? n : 0);
  const [index, select] = useState(0);
  const wide = n > 6;
  const width = wide ? 58 : 76;
  const place = view.places[index];
  const label = place.kind === "MEANING" ? c.meaning : place.kind === "WATCH" ? t.divination.card.watch : place.kind === "ACT" ? c.step
    : fmt(t.divination.card.theme, { theme: t.themes[place.kind] });

  function turn(i: number) {
    if (busy || i > open || i >= n) return;
    select(i);
    reveal(Math.max(open, i + 1));
  }

  return <>
    <p className="text-center text-sm text-muted">{c.order}</p>
    <div className="relative flex flex-wrap justify-center gap-2">
      {view.places.map((p, i) => (
        <motion.button key={i} type="button" initial={reduce || shown ? false : { y: -24, scale: 0.8 }} animate={{ y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: i * 0.08 + (dealt ? 0.3 : 0), ease: [0.2, 0.8, 0.2, 1] }}
          disabled={i > open || busy} aria-pressed={open > 0 && index === i} aria-current={i === open ? "step" : undefined}
          className={`glass flex min-w-0 flex-col items-center gap-2 rounded-2xl px-1 py-3 text-[13px] leading-5 [overflow-wrap:anywhere] disabled:opacity-55 aria-pressed:text-accent aria-[current=step]:ring-2 aria-[current=step]:ring-tab ${wide ? "w-[calc((100%-24px)/4)]" : "w-[calc((100%-16px)/3)]"}`}
          onClick={() => turn(i)}>
          <span>{p.name}</span>
          <span className="relative mt-auto">
            {i === open && !busy && <span aria-hidden className={fx.beckon} />}
            <FlipCard open={i < open} live={!shown} front={<Face place={p} width={width} />} back={<TarotCardBack width={width} />} sparks="!w-[210px]" />
          </span>
          <span className="flex min-h-10 flex-col justify-center">{i < open ? <>{p.card.name}{p.reversed && <small className="text-muted">{c.reversed}</small>}</> : "·"}</span>
        </motion.button>
      ))}
      {open === n && !shown && <Sparks delay={1.1} />}
    </div>
    {open > 0 && <motion.section key={index} initial={reduce || shown ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: shown ? 0 : 0.4 }}
      className="glass flex flex-col gap-4 rounded-[26px] p-5" aria-live="polite">
      <div className="flex items-center gap-4">
        <Face place={place} width={76} />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm text-accent">{place.name}</p>
          <h2 className="serif text-xl">{place.card.name}{place.reversed && <span className="text-base text-muted"> · {c.reversed}</span>}</h2>
          <p>{place.card.keyword}</p>
        </div>
      </div>
      <p className="serif text-[17px] leading-7">{place.ask}</p>
      <DetailRows rows={[
        [place.reversed ? c.stuck : label, place.text],
        [c.turn, place.turn],
        [c.meaning, place.kind === "MEANING" ? null : place.card.meaning],
        [t.divination.card.scene, place.card.scene],
        [c.step, [place.text, place.turn].includes(place.card.act) ? null : place.card.act],
      ]} />
      <Keywords words={place.card.keywords} />
    </motion.section>}
    {open < n && <div className="flex flex-col gap-1">
      <button type="button" className="glass-strong rounded-3xl p-4 text-center" disabled={busy} onClick={() => turn(open)}>
        <span className="block text-sm font-semibold text-tab" aria-live="polite">{open + 1} / {n} · {fmt(c.flip, { name: view.places[open].name })}</span>
        <span className="serif mt-2 block text-lg">{view.places[open].ask}</span>
      </button>
      {n - open > 1 && <button type="button" className="min-h-11 text-sm text-tab" disabled={busy} onClick={() => reveal(n)}>{c.all}</button>}
    </div>}
    {open === n && <>
      <section className="glass flex flex-col gap-3 rounded-[24px] p-5" aria-live="polite">
        <h2 className="serif text-lg font-semibold">{c.together}</h2>
        {view.combo.map((line) => <p key={line} className="text-[15px] leading-7">{line}</p>)}
        <h3 className="mt-1 text-[13px] text-accent">{c.question}</h3>
        <p className="serif text-[17px] leading-7">{view.close}</p>
      </section>
      {children}
    </>}
  </>;
}

/** 写进心事时带过去的内容 */
export function spreadPrompt(view: SpreadView, reversed: string): string {
  return view.places.map((p) => `${p.name} · ${p.card.name}${p.reversed ? ` · ${reversed}` : ""} — ${p.card.keyword}`).join("\n") + "\n" + view.close;
}
