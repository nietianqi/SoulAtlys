"use client";
import { useDayApi } from "@/lib/dayApi";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { StarField } from "@/components/art/StarField";
import { Halo } from "@/components/divination/fx/Halo";
import { Sparks } from "@/components/divination/fx/Sparks";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Folded } from "@/components/tools/GuideFold";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { sleep } from "@/lib/fresh";
import { scratch } from "@/lib/hooks";
import type { AnswerBookState, AnswerPage } from "@/lib/types";

type OpenResult = AnswerPage & { used: number; remaining: number; limit: number };

export function AnswerBook({ children }: { children?: ReactNode }) {
  const { t, href, locale } = useI18n();
  const state = useDayApi<AnswerBookState>("/answer-book/today", locale);

  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [opened, count] = useState(0);
  const reduce = useReducedMotion();

  const shown = state.data?.last ?? null;
  const remaining = state.data?.remaining ?? 0;
  const limitReached = state.data !== null && remaining === 0;

  const open = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const [r] = await Promise.all([api<OpenResult>("/answer-book/open", { method: "POST", locale }), !reduce && sleep(1.3)]);
      count((n) => n + 1);
      state.setData({ used: r.used, remaining: r.remaining, limit: r.limit, last: r });
    } catch (e) {
      if (e instanceof ApiError && e.code === "DAILY_LIMIT") state.reload();
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div className="sky-band absolute inset-x-0 top-0 h-[530px] bg-[linear-gradient(180deg,var(--hero-from),var(--hero-to)_88%,transparent)]" />
      <StarField count={155} className="h-[530px]" />
      <TopBar title={t.answerBook.title} backHref={href("/explore#tarot")} onDark />

      <div className="relative z-10 flex flex-1 flex-col items-center gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] text-[var(--hero-ink)] ring-1 ring-white/25">{t.common.entertainment}</span>

        {/* 书（连同提示）和答案共用一块位置，翻开后答案就在眼前。这块始终在夜空背景上，下面的按钮和次数在浅色背景上 */}
        <div aria-live="polite" className="relative isolate grid min-h-[344px] w-full place-items-center">
          <AnimatePresence mode="wait" initial={false}>
            {busy || !shown ? (
              <motion.div
                key="book"
                className="flex flex-col items-center"
                initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.1 }}
                transition={{ duration: reduce ? 0 : 0.2 }}
              >
                <div aria-hidden="true" className="relative isolate my-[55px] w-[220px] text-[#f3dfaa]" style={{ perspective: 700 }}>
                  <Halo casting={busy} className="!w-[240px]" />
                  <svg viewBox="0 0 220 130">
                    <path d="M110 24C86 10 44 10 14 18v94c30-8 72-8 96 6Z" className="fill-white/15" stroke="currentColor" strokeWidth="2" />
                    <path d="M110 24c24-14 66-14 96-6v94c-30-8-72-8-96 6Z" className="fill-white/15" stroke="currentColor" strokeWidth="2" />
                    <path d="M34 44h52M34 60h44M34 76h52M134 44h52M140 60h44M134 76h52" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" />
                    <path d="M110 24v94" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  {busy && !reduce && <>
                    {[0, 1, 2, 3].map((i) => (
                      <motion.span
                        key={i}
                        className="absolute left-1/2 top-[19px] h-[96px] w-[95px] origin-left rounded-r-md border border-[#f3dfaa] bg-[linear-gradient(90deg,#c9b98f,#fff8e4_30%)]"
                        initial={{ rotateY: 0, opacity: 0 }}
                        animate={{ rotateY: -180, opacity: [0, 0.95, 0.95, 0] }}
                        transition={{ duration: 0.62, delay: i * 0.17, repeat: Infinity, repeatDelay: 0.06, ease: "easeInOut" }}
                      />
                    ))}
                    <Sparks gather />
                  </>}
                </div>
                <p className="whitespace-pre-line text-center text-[15px] leading-7 text-[var(--hero-ink)]">{t.answerBook.hint}</p>
              </motion.div>
            ) : (
              <motion.section
                key={`${opened}-${shown.page}`}
                initial={reduce ? false : { opacity: 0, scaleX: 0.4, scaleY: 0.85 }}
                animate={{ opacity: 1, scaleX: 1, scaleY: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: reduce ? 0 : 0.35, ease: "easeOut" }}
                className="glass-strong flex w-full flex-col items-center gap-2 rounded-[26px] px-6 py-6 text-center"
              >
                <span className="text-[12px] tracking-widest text-accent">{fmt(t.answerBook.page, { n: shown.page })}</span>
                <p className="serif text-[22px] font-bold leading-9">{shown.answer}</p>
                <p className="text-[14px] leading-6 text-muted">{shown.followUp}</p>
              </motion.section>
            )}
          </AnimatePresence>
          {!busy && opened > 0 && <Sparks key={opened} />}
        </div>

        {state.loading && <p role="status" className="text-white">{t.common.loading}</p>}
        {state.error && <button className="btn-ghost glass" onClick={state.reload}>{t.common.error} · {t.common.retry}</button>}
        {!state.loading && state.data && !limitReached && (
          <>
            <button type="button" onClick={open} disabled={busy} className="btn-primary w-full max-w-[320px]">
              {t.answerBook.open}
            </button>
            <span className="-mt-2 text-[13px] text-muted">{fmt(t.answerBook.left, { n: remaining })}</span>
          </>
        )}
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {t.common.error}
          </p>
        )}

        {limitReached && (
          <section className="glass-strong w-full rounded-[24px] px-5 py-4">
            <h2 className="text-[16px] font-semibold">{t.answerBook.enough}</h2>
            <p className="mt-1 text-[14px] leading-6 text-muted">{t.answerBook.enoughBody}</p>
          </section>
        )}

        <Link
          href={href("/journal/new")}
          onClick={() => scratch.set("journalSource", { kind: "ANSWER_BOOK", label: t.answerBook.title, prompt: shown?.followUp ?? "" })}
          className={limitReached ? "btn-primary w-full max-w-[320px]" : "btn-ghost glass w-full max-w-[320px]"}
        >
          <Icon name="pen" size={18} />
          {t.answerBook.writeDown}
        </Link>

        <Link href={href("/help")} className="min-h-11 content-center text-[14px] text-danger">
          {t.common.help}
        </Link>
        <p className="text-center text-[12px] leading-5 text-soft">{t.answerBook.footer}</p>
      </div>
      <Folded value={!!shown}>{children}</Folded>
    </main>
  );
}
