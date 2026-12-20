"use client";
import { useDayApi } from "@/lib/dayApi";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { StarField } from "@/components/art/StarField";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch } from "@/lib/hooks";
import type { AnswerBookState, AnswerPage } from "@/lib/types";

type OpenResult = AnswerPage & { used: number; remaining: number; limit: number };

export default function AnswerBookPage() {
  const { t, href, locale } = useI18n();
  const state = useDayApi<AnswerBookState>("/answer-book/today", locale);

  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const shown = state.data?.last ?? null;
  const remaining = state.data?.remaining ?? 0;
  const limitReached = state.data !== null && remaining === 0;

  const open = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const r = await api<OpenResult>("/answer-book/open", { method: "POST", locale });

      state.setData({ used: r.used, remaining: r.remaining, limit: r.limit, last: r });
    } catch (e) {
      if (e instanceof ApiError && e.code === "DAILY_LIMIT") state.reload();
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col">
      <div className="absolute inset-x-0 top-0 h-[480px] bg-[linear-gradient(180deg,var(--hero-from),var(--hero-to)_82%,transparent)]" />
      <StarField count={140} className="h-[480px]" />
      <TopBar title={t.answerBook.title} backHref={href("/explore#tarot")} onDark />

      <div className="relative z-10 flex flex-1 flex-col items-center gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] text-[var(--hero-ink)] ring-1 ring-white/25">{t.common.entertainment}</span>

        <svg aria-hidden="true" viewBox="0 0 220 130" className="mt-2 w-[220px] text-[#f3dfaa]">
          <path d="M110 24C86 10 44 10 14 18v94c30-8 72-8 96 6Z" className="fill-white/15" stroke="currentColor" strokeWidth="2" />
          <path d="M110 24c24-14 66-14 96-6v94c-30-8-72-8-96 6Z" className="fill-white/15" stroke="currentColor" strokeWidth="2" />
          <path d="M34 44h52M34 60h44M34 76h52M134 44h52M140 60h44M134 76h52" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" />
          <path d="M110 24v94" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        <p className="whitespace-pre-line text-center text-[15px] leading-7 text-[var(--hero-ink)]">{t.answerBook.hint}</p>

        {state.loading && <p role="status" className="text-white">{t.common.loading}</p>}
        {state.error && <button className="btn-ghost glass" onClick={state.reload}>{t.common.error} · {t.common.retry}</button>}
        {!state.loading && state.data && !limitReached && (
          <>
            <span className="text-[13px] text-[var(--hero-muted)]">{fmt(t.answerBook.left, { n: remaining })}</span>
            <button type="button" onClick={open} disabled={busy} className="btn-primary w-full max-w-[320px]">
              {t.answerBook.open}
            </button>
          </>
        )}
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {t.common.error}
          </p>
        )}

        <AnimatePresence mode="wait">
          {shown && (
            <motion.section
              key={`${shown.page}-${shown.answer}`}
              initial={{ opacity: 0, y: 16, rotateX: -20 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.5 }}
              aria-live="polite"
              className="glass-strong flex w-full flex-col items-center gap-2 rounded-[26px] px-6 py-6 text-center"
            >
              <span className="text-[12px] tracking-widest text-accent">{fmt(t.answerBook.page, { n: shown.page })}</span>
              <p className="serif text-[22px] font-bold leading-9">{shown.answer}</p>
              <p className="text-[14px] leading-6 text-muted">{shown.followUp}</p>
            </motion.section>
          )}
        </AnimatePresence>

        {limitReached && (
          <section className="glass w-full rounded-[24px] px-5 py-4">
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
    </main>
  );
}
