"use client";

import { useRef, useState, type ReactNode } from "react";
import { ResultExits } from "@/components/divination/ResultExits";
import { Wheel, type WheelHandle } from "@/components/divination/Wheel";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Folded } from "@/components/tools/GuideFold";
import type { WheelPresets } from "@/content/tools/wheel";
import { fmt, useI18n } from "@/i18n/provider";
import { charCount, hitsCrisis, randomIndex } from "@/lib/divination";
import { useApi, usePrivateVisit } from "@/lib/hooks";
import { useReducedMotion } from "@/lib/reducedMotion";
import type { QuizRecommendation } from "@/lib/types";
import { countUse } from "@/lib/visits";

const MIN = 2;
const MAX = 6;
const MAX_CHARS = 12;

type Props = { presets: WheelPresets; children?: ReactNode };
type Problem = "tooFew" | "tooLong" | "checkFailed" | null;

/**
 * 命运转盘（PRD F04、T04-9）。选项只存在这个页面的状态里：不上传、不存到设备，离开页面即清空。
 * 危机检查用服务端提供的词表在设备上完成；命中时不转动，只显示求助资源。
 */
export function FortuneWheel({ presets, children }: Props) {
  // 离开时停掉没转完的转盘，并清空选项
  return <WheelGame key={usePrivateVisit()} presets={presets}>{children}</WheelGame>;
}

function WheelGame({ presets, children }: Props) {
  const { t, href, locale } = useI18n();
  const reduceMotion = useReducedMotion();
  const terms = useApi<{ terms: string[] }>("/safety/terms");
  const rec = useApi<{ recommendation: QuizRecommendation | null }>("/quiz-recommendation", locale);
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [problem, setProblem] = useState<Problem>(null);
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [won, land] = useState(0);
  const [crisis, setCrisis] = useState(false);
  const wheel = useRef<WheelHandle>(null);

  const filled = options.map((o) => o.trim()).filter(Boolean);
  const labels = filled.length >= MIN ? filled : [fmt(t.wheel.option, { n: 1 }), fmt(t.wheel.option, { n: 2 })];

  const update = (next: string[]) => {
    setOptions(next);
    setPicked(null);
    setProblem(null);
  };

  const spin = async () => {
    if (filled.length < MIN) return setProblem("tooFew");
    if (filled.some((o) => charCount(o) > MAX_CHARS)) return setProblem("tooLong");
    if (!terms.data) return setProblem("checkFailed");
    if (filled.some((o) => hitsCrisis(o, terms.data!.terms))) {
      setCrisis(true);
      return;
    }
    setProblem(null);
    setPicked(null);
    setSpinning(true);
    const index = randomIndex(filled.length);
    await wheel.current?.spin(index, reduceMotion);
    setSpinning(false);
    land(index);
    setPicked(filled[index]);
    countUse();
  };

  if (crisis) {
    // 只显示求助资源：不转动，没有分享和推荐入口（T04-9）
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.help.title} backHref={href("/explore#tarot")} />
        <div className="flex flex-col gap-4 px-5 pb-8">
          <h2 className="serif text-[22px] font-bold">{t.journal.crisis}</h2>
          <p className="text-[15px] leading-7 text-muted">{t.wheel.crisisBody}</p>
          <HelpResources />
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(70%_60%_at_50%_35%,rgba(120,136,230,0.28),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_35%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={t.wheel.title} backHref={href("/explore#tarot")} />

      <div className="relative flex flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <p className="text-center text-[14px] leading-6 text-muted">{t.wheel.lead}</p>
        <Wheel labels={labels} ref={wheel} spinning={spinning} won={picked ? won : null} />

        <div aria-live="polite" className="w-full">
          {picked && (
            <section className="glass-strong flex flex-col items-center gap-1 rounded-[24px] px-5 py-4 text-center">
              <span className="text-[13px] text-muted">{t.wheel.picked}</span>
              <span className="serif break-all text-[28px] font-bold">{picked}</span>
              <span className="text-[12px] text-soft">{t.wheel.smallThings}</span>
            </section>
          )}
        </div>

        {picked ? (
          <ResultExits
            recommendation={rec.data?.recommendation ?? null}
            journal={{ kind: "WHEEL", label: `${t.wheel.title} · ${picked}`, prompt: fmt(t.wheel.prompt, { choice: picked }) }}
            secondary={{ label: t.wheel.again, icon: "refresh", onClick: spin }}
          />
        ) : (
          <button type="button" onClick={spin} disabled={spinning || terms.loading} className="btn-primary w-full max-w-[340px]">
            <Icon name="wheel" size={20} />
            {spinning ? t.wheel.spinning : t.wheel.spin}
          </button>
        )}

        {problem && (
          <p role="alert" className="text-[13px] text-danger">
            {t.wheel[problem]}
          </p>
        )}

        <div role="group" aria-label={presets.label} className="flex w-full flex-wrap justify-center gap-2">
          {presets.sets.map(([name, list]) => (
            <button key={name} type="button" disabled={spinning} onClick={() => update([...list])} className="glass min-h-11 rounded-full px-4 text-[14px]">{name}</button>
          ))}
        </div>

        <fieldset disabled={spinning} className="glass flex w-full flex-col gap-2.5 rounded-[24px] px-4 py-4">
          <legend className="sr-only">{t.wheel.lead}</legend>
          {options.map((value, i) => {
            const n = i + 1;
            const count = charCount(value.trim());
            return (
              <div key={i} className="flex items-center gap-2">
                <label className="relative flex-1">
                  <span className="sr-only">{fmt(t.wheel.option, { n })}</span>
                  <input
                    value={value}
                    onChange={(e) => update(options.map((o, j) => (j === i ? e.target.value : o)))}
                    placeholder={i === 0 ? t.wheel.placeholder : fmt(t.wheel.option, { n })}
                    maxLength={MAX_CHARS * 2}
                    aria-invalid={count > MAX_CHARS}
                    className="field min-h-12 w-full rounded-2xl pr-14"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute right-4 top-1/2 -translate-y-1/2 text-[12px] tabular-nums ${count > MAX_CHARS ? "text-danger" : "text-soft"}`}
                  >
                    {count}/{MAX_CHARS}
                  </span>
                </label>
                {options.length > MIN && (
                  <button
                    type="button"
                    onClick={() => update(options.filter((_, j) => j !== i))}
                    aria-label={fmt(t.wheel.remove, { n })}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-soft"
                  >
                    <Icon name="close" size={18} />
                  </button>
                )}
              </div>
            );
          })}
          {options.length < MAX && (
            <button
              type="button"
              onClick={() => update([...options, ""])}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl text-[14px] text-accent"
            >
              <Icon name="plus" size={16} />
              {t.wheel.add}
            </button>
          )}
        </fieldset>

        <p className="flex items-center gap-1.5 text-center text-[12px] leading-5 text-soft">
          <Icon name="lock" size={12} className="shrink-0" />
          {t.wheel.local}
        </p>
        {!picked && <p className="text-[12px] text-soft">{t.wheel.smallThings}</p>}
      </div>
      <Folded value={!!picked}>{children}</Folded>
    </main>
  );
}
