"use client";
import { useDayApi } from "@/lib/dayApi";

import { reading } from "@/i18n/reading";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { useState } from "react";
import { StarField } from "@/components/art/StarField";
import { LenormandCardFace } from "@/components/divination/LenormandCardFace";
import { ResultExits } from "@/components/divination/ResultExits";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";

import type { LenormandCard, LenormandPair } from "@/lib/types";

/** 雷诺曼：每天一组两张，主题牌和提示牌（PRD F04）。组合由服务端按东京日期决定，同一天重开不变。 */
export default function LenormandPage() {
  const { t, href, locale } = useI18n();
  const today = useDayApi<LenormandPair>("/lenormand/daily", locale);
  const copy = reading[locale];
  const reduce = useReducedMotion();
  const [sealed,seal] = useState<string|null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scope, animate] = useAnimate();

  const notDrawn = today.error?.code === "NOT_DRAWN";

  const draw = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const request = api<LenormandPair>("/lenormand/daily", { method: "POST", locale });
      const [pair] = await Promise.all([request, animate(scope.current, { y: [0, -10, 0], scale: [1, 1.04, 1] }, { duration: reduce?0:0.7, ease: "easeInOut" })]);
      seal(pair.date);
      today.setData(pair);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const pair = today.data;

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[440px] bg-[linear-gradient(180deg,var(--hero-from)_0%,var(--hero-to)_70%,transparent_100%)]" />
      <StarField count={160} className="h-[440px]" />
      <TopBar title={t.lenormand.title} backHref={href("/explore#tarot")} onDark />

      {today.loading && !pair && <p className="relative mt-24 text-center text-[var(--hero-muted)]">{t.common.loading}</p>}

      {today.error && !notDrawn && (
        <div className="relative mx-5 mt-24 flex flex-col items-center gap-4 text-center">
          <p className="text-[var(--hero-muted)]">{t.common.error}</p>
          <button type="button" onClick={today.reload} className="btn-primary">
            {t.common.retry}
          </button>
        </div>
      )}

      {notDrawn && !pair && (
        <div className="relative z-10 flex flex-1 flex-col px-5">
          <p className="mt-8 whitespace-pre-line text-center text-[15px] leading-7 text-[var(--hero-muted)]">{t.lenormand.lead}</p>
          <div ref={scope} className="mx-auto mt-10 flex items-end gap-4">
            {[0, 1].map((i) => (
              <motion.div
                key={i}
                initial={reduce?false:{ opacity: 0, y: 24, rotate: i ? 6 : -6 }}
                animate={{ opacity: 1, y: 0, rotate: i ? 6 : -6 }}
                transition={{ duration: 0.6, delay: i * 0.12, ease: "easeOut" }}
              >
                <LenormandCardFace faceDown width={128} />
              </motion.div>
            ))}
          </div>
          <div className="mt-auto flex flex-col items-center gap-3 pb-[max(24px,env(safe-area-inset-bottom))] pt-8">
            {failed && (
              <p role="alert" className="text-sm text-danger">
                {t.common.error}
              </p>
            )}
            <button type="button" onClick={draw} disabled={busy} className="btn-primary w-full max-w-[340px]">
              {busy ? t.lenormand.drawing : t.lenormand.draw}
            </button>
            <p className="flex items-center gap-1.5 text-[12px] text-muted">
              <Icon name="sparkle" size={12} className="text-accent" />
              {t.draw.footer} · {t.lenormand.sameToday}
            </p>
          </div>
        </div>
      )}

      {pair && (
        <div className="relative z-10 flex flex-1 flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <span className="mt-2 rounded-full bg-white/15 px-3 py-1 text-[12px] text-[var(--hero-muted)] ring-1 ring-white/25">
            {t.common.entertainment}
          </span>

          <div className="flex items-start justify-center gap-4" style={{ perspective: 900 }}>
            <DrawnCard card={pair.topicCard} label={t.lenormand.topicCard} delay={0} />
            {sealed===pair.date?<button onClick={()=>seal(null)} className="flex flex-col items-center gap-2">
              <LenormandCardFace faceDown width={128}/>
              <span className="glass-strong rounded-full px-3 py-1 text-xs font-semibold">{copy.hintCard}</span>
            </button>:<DrawnCard card={pair.hintCard} label={t.lenormand.hintCard} delay={0} />}
          </div>

          {sealed===pair.date?<section className="glass-strong w-full rounded-3xl p-5 text-center">
            <h2 className="serif text-xl">{pair.topicCard.name} · {pair.topicCard.topic}</h2>
            <p className="my-3 leading-6 text-muted">{copy.first}</p>
            <button className="btn-primary w-full" onClick={()=>seal(null)}>{copy.hintCard}</button>
          </section>:<>
          <section aria-labelledby="reading" className="glass-strong mt-2 w-full rounded-[24px] px-5 py-4">
            <h2 id="reading" className="text-[13px] text-muted">
              {t.lenormand.reading}
            </h2>
            <p className="serif mt-1.5 text-[18px] font-semibold leading-8">{pair.reading}</p>
          </section>

          <section aria-labelledby="think" className="glass w-full rounded-[24px] px-5 py-4">
            <h2 id="think" className="flex items-center gap-2 text-[15px] font-semibold">
              <Icon name="sparkle" size={14} className="text-accent" />
              {t.lenormand.think}
            </h2>
            <p className="mt-1.5 text-[16px] leading-7">{pair.question}</p>
          </section>

          <p className="text-[12px] text-soft">{t.lenormand.sameToday}</p>

          <ResultExits
            recommendation={pair.recommendation}
            journal={{
              kind: "LENORMAND",
              label: `${t.lenormand.title} · ${pair.topicCard.name} + ${pair.hintCard.name}`,
              prompt: pair.question,
            }}
          />
          </>}
        </div>
      )}
    </main>
  );
}

function DrawnCard({ card, label, delay }: { card: LenormandCard; label: string; delay: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.figure
      initial={reduce?false:{ rotateY: 90, opacity: 0, y: 12 }}
      animate={{ rotateY: 0, opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] }}
      className="flex flex-col items-center gap-2"
    >
      <LenormandCardFace card={card} width={128} />
      <figcaption className="glass-strong rounded-full px-3 py-1 text-[12px] font-semibold tracking-[0.15em]">{label}</figcaption>
    </motion.figure>
  );
}
