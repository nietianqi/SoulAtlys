"use client";
import { useDayApi } from "@/lib/dayApi";

import { reading } from "@/i18n/reading";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { StarField } from "@/components/art/StarField";
import { LenormandCardFace } from "@/components/divination/LenormandCardFace";
import { FlipCard } from "@/components/divination/fx/FlipCard";
import { Halo } from "@/components/divination/fx/Halo";
import { Shuffle, SHUFFLE } from "@/components/divination/fx/Shuffle";
import fx from "@/components/divination/fx/fx.module.css";
import { DetailRows, Keywords } from "@/components/divination/Detail";
import { ResultExits } from "@/components/divination/ResultExits";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { sleep } from "@/lib/fresh";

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
  // 这次进来才抽的牌要翻牌；再次查看直接显示
  const [live, enliven] = useState(false);

  const notDrawn = today.error?.code === "NOT_DRAWN";

  const draw = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const request = api<LenormandPair>("/lenormand/daily", { method: "POST", locale });
      const [pair] = await Promise.all([request, !reduce && sleep(SHUFFLE)]);
      seal(pair.date);
      enliven(true);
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
      <div className="sky-band absolute inset-x-0 top-0 h-[440px] bg-[linear-gradient(180deg,var(--hero-from)_0%,var(--hero-to)_70%,transparent_100%)]" />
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
          <div className="mt-20">
            <Shuffle back={<LenormandCardFace faceDown width={120} />} width={120} height={180} active={busy} />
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

          <div className="relative isolate flex items-start justify-center gap-4">
            <Halo className="!w-[250px]" />
            <DrawnCard card={pair.topicCard} label={t.lenormand.topicCard} live={live} delay={0.2} />
            <DrawnCard card={pair.hintCard} label={t.lenormand.hintCard} live={live} onOpen={sealed===pair.date?()=>seal(null):undefined} openLabel={copy.hintCard} />
          </div>

          {sealed===pair.date?<section className="glass-strong w-full rounded-3xl p-5 text-center">
            <h2 className="serif text-xl">{pair.topicCard.name} · {pair.topicCard.topic}</h2>
            <p className="my-3 leading-6 text-muted">{copy.first}</p>
            <button className="btn-primary w-full" onClick={()=>seal(null)}>{copy.hintCard}</button>
          </section>:<motion.div className="flex w-full flex-col items-center gap-4" initial={live&&!reduce?{ opacity: 0, y: 14 }:false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.6 }}>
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

          <section aria-labelledby="each" className="flex w-full flex-col gap-3">
            <h2 id="each" className="px-1 text-[15px] font-semibold">
              {t.lenormand.each}
            </h2>
            {[pair.topicCard, pair.hintCard].map((card, i) => (
              <article key={card.number} className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
                <div className="text-center">
                  <p className="text-[12px] text-muted">{i ? t.lenormand.hintCard : t.lenormand.topicCard}</p>
                  <h3 className="serif text-[19px] font-semibold">{card.name}</h3>
                </div>
                <Keywords words={card.keywords} />
                <DetailRows
                  rows={[
                    [t.lenormand.symbol, card.symbol],
                    [t.lenormand.love, card.love],
                    [t.lenormand.work, card.work],
                  ]}
                />
              </article>
            ))}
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
          </motion.div>}
        </div>
      )}
    </main>
  );
}

function DrawnCard({ card, label, live, delay = 0, onOpen, openLabel }: { card: LenormandCard; label: string; live: boolean; delay?: number; onOpen?: () => void; openLabel?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.figure
      initial={reduce||live?false:{ rotateY: 90, opacity: 0, y: 12 }}
      animate={{ rotateY: 0, opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative flex flex-col items-center gap-2"
    >
      <div className="relative">
        {onOpen && <span aria-hidden="true" className={fx.beckon} />}
        <FlipCard open={!onOpen} live={live} delay={delay} front={<LenormandCardFace card={card} width={128} />} back={<LenormandCardFace faceDown width={128} />} sparks="!w-[290px]" />
      </div>
      <figcaption className="glass-strong rounded-full px-3 py-1 text-[12px] font-semibold tracking-[0.15em]">{onOpen ? openLabel : label}</figcaption>
      {onOpen && <button type="button" onClick={onOpen} aria-label={openLabel} className="absolute inset-0 z-10 rounded-2xl" />}
    </motion.figure>
  );
}
