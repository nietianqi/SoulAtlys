"use client";

import { useEffect, useRef, useState } from "react";
import { pause } from "@/i18n/pause";
import { fmt, useI18n } from "@/i18n/provider";
import { usePrivateVisit } from "@/lib/hooks";
import { breathAt, breathSeconds, GROUND, muscleAt, remainingTime, SLOW_MINUTES, timedBreath, type Minutes, RELAX, shuffled, TENSE, WORD_SECONDS, type PracticeText } from "@/lib/practice";
import { countUse } from "@/lib/visits";
import { Controls, Done, useClock, type Labels } from "./parts";

type Of<K extends "breath" | "muscle" | "ground" | "shuffle"> = { c: Labels; copy: PracticeText[K] };
const box = "glass-strong flex flex-col gap-4 rounded-[28px] p-5";
const orb = "grid place-items-center rounded-full bg-radial from-indigo-100 via-sky-200 to-indigo-400 text-indigo-950 shadow-lg";

/** 离开这一页再回来，从头开始，不在后台继续走 */
export function Breath(props: Of<"breath">) {
  return <BreathRun key={usePrivateVisit()} {...props} />;
}
function BreathRun({ c, copy }: Of<"breath">) {
  const [which, choose] = useState(0);
  const [minutes, setMinutes] = useState<Minutes>(2);
  const pattern = timedBreath(which, minutes);
  const total = breathSeconds(pattern);
  const clock = useClock(total);
  const { round, phase, left, size } = breathAt(pattern, clock.elapsed);
  return (
    <section className={box}>
      <div role="group" className="grid grid-cols-3 gap-1.5">
        {copy.patterns.map(([name, note], i) => (
          <button key={name} type="button" aria-pressed={which === i} disabled={clock.running} onClick={() => { if (i !== which) { clock.reset(); choose(i); } }}
            className="glass flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-2 text-center text-[14px] font-medium leading-5 aria-pressed:bg-[var(--chip-on)] aria-pressed:text-tab [&:lang(ko)]:break-keep">
            {name}<small className="text-[12px] font-normal leading-4 text-muted">{note}</small>
          </button>
        ))}
      </div>
      {which === 0 && <div role="group" aria-label={copy.duration} className="flex items-center justify-between gap-1 text-sm">
        <span className="text-muted">{copy.duration}</span>
        <div className="glass flex rounded-full p-1">
          {SLOW_MINUTES.map(m => <button type="button" key={m} disabled={clock.running} aria-pressed={minutes === m}
            className="min-h-10 rounded-full px-3 tabular-nums aria-pressed:bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:text-tab"
            onClick={() => { if (m !== minutes) { clock.reset(); setMinutes(m); } }}>
            {fmt(copy.minute, { n: m })}
          </button>)}
        </div>
      </div>}
      {clock.over ? <Done c={c} /> : (
        <div className="flex flex-col items-center gap-3">
          <div className="grid size-56 place-items-center">
            <div aria-hidden className={`${orb} col-start-1 row-start-1 size-56 transition-transform duration-1000 ease-linear motion-reduce:transition-none`} style={{ transform: `scale(${clock.elapsed || clock.running ? 0.5 + size * 0.5 : 0.5})` }} />
            {/* 圆圈在缩放，文字要另外放到它上面，不然会被盖住 */}
            <p className="relative z-10 col-start-1 row-start-1 flex flex-col items-center text-indigo-950">
              <span aria-live="polite" className="serif text-[22px] font-semibold">{copy.phases[phase]}</span>
              <span aria-hidden className="text-[20px] tabular-nums">{left}</span>
            </p>
          </div>
          <p className="text-[13px] tabular-nums text-muted">{fmt(c.round, { n: round, total: pattern.rounds })} · {remainingTime(total - clock.elapsed)}</p>
        </div>
      )}
      <Controls clock={clock} />
    </section>
  );
}

export function Muscle(props: Of<"muscle">) {
  return <MuscleRun key={usePrivateVisit()} {...props} />;
}
function MuscleRun({ c, copy }: Of<"muscle">) {
  const clock = useClock(copy.steps.length * (TENSE + RELAX));
  const { step, tense, left } = muscleAt(clock.elapsed, copy.steps.length);
  const [part, how] = copy.steps[step];
  return (
    <section className={box}>
      {clock.over ? <Done c={c} /> : (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-[13px] tabular-nums text-muted">{step + 1} / {copy.steps.length}</p>
          <div className={`${orb} size-36 transition-transform duration-700 ${tense && clock.elapsed + Number(clock.running) > 0 ? "scale-90" : ""}`}>
            <span className="flex flex-col items-center"><span className="serif text-[20px] font-semibold">{tense ? copy.tense : copy.relax}</span><span aria-hidden className="text-[20px] tabular-nums">{left}</span></span>
          </div>
          <div aria-live="polite" className="flex min-h-[76px] flex-col gap-1">
            <p className="serif text-[20px] font-semibold">{part}</p>
            <p className="text-[15px] leading-7 text-muted">{tense ? how : copy.relaxLine}</p>
          </div>
        </div>
      )}
      <Controls clock={clock} />
    </section>
  );
}

export function Ground(props: Of<"ground">) {
  return <GroundRun key={usePrivateVisit()} {...props} />;
}
function GroundRun({ c, copy }: Of<"ground">) {
  const { locale } = useI18n();
  const [step, setStep] = useState(0);
  const [found, setFound] = useState(0);
  const go = () => {
    setStep(step + 1);
    setFound(0);
    if (step + 1 === GROUND.length) countUse();
  };
  if (step === GROUND.length) {
    return (
      <section className={box}>
        <Done c={c} />
        <button type="button" className="btn-ghost glass" onClick={() => setStep(0)}>{pause[locale].reset}</button>
      </section>
    );
  }
  const [title, hint] = copy.steps[step];
  return (
    <section className={box}>
      <div aria-live="polite" className="flex min-h-[76px] flex-col gap-1 text-center">
        <p className="serif text-[22px] font-semibold leading-8">{title}</p>
        <p className="text-[15px] leading-7 text-muted">{hint}</p>
      </div>
      <p className="flex justify-center gap-2.5" aria-label={`${found} / ${GROUND[step]}`} role="img">
        {Array.from({ length: GROUND[step] }, (_, i) => <span key={i} className={`size-9 rounded-full border-2 border-[var(--tab-active)] transition-colors ${i < found ? "bg-[var(--tab-active)]" : "opacity-40"}`} />)}
      </p>
      <button type="button" className="btn-primary" onClick={() => (found + 1 >= GROUND[step] ? go() : setFound(found + 1))}>{copy.found}</button>
      <button type="button" className="min-h-11 text-[14px] text-muted" onClick={go}>{copy.skip}</button>
    </section>
  );
}

export function Shuffle(props: Of<"shuffle">) {
  return <ShuffleRun key={usePrivateVisit()} {...props} />;
}
function ShuffleRun({ c, copy }: Of<"shuffle">) {
  const { locale } = useI18n();
  const p = pause[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState(copy.words);
  const { elapsed, over, start, stop, reset } = useClock(copy.words.length * WORD_SECONDS);
  useEffect(() => { if (over) dialog.current?.close(); }, [over]);
  function begin() {
    setWords(shuffled(copy.words));
    reset();
    start();
    dialog.current?.showModal();
  }
  return (
    <section className={box}>
      {over ? <Done c={c} /> : <p className="serif py-3 text-center text-[17px] leading-8">{copy.hint}</p>}
      <button type="button" className="btn-primary" onClick={begin}>{elapsed ? p.reset : p.begin}</button>
      {/* 整屏变暗，躺在床上不刺眼 */}
      <dialog ref={dialog} aria-label={copy.hint} onClose={stop} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-[#05070f] text-[#8f98b8]">
        <div className="flex h-full flex-col items-center justify-center gap-24 pb-[max(24px,env(safe-area-inset-bottom))]">
          <p aria-live="polite" className="serif px-6 text-center text-[34px]">{words[Math.floor(elapsed / WORD_SECONDS)]}</p>
          <button type="button" className="min-h-12 rounded-full border border-[#2a3150] px-8 text-[15px]" onClick={() => dialog.current?.close()}>{copy.stop}</button>
        </div>
      </dialog>
    </section>
  );
}
