"use client";

import { motion } from "motion/react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import type { QuizDetail, QuizResult } from "@/lib/types";

export default function QuizTakePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const { data: quiz, error, reload } = useApi<QuizDetail>(`/quizzes/${slug}`, locale);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (error) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.quiz.intro} />
        <button type="button" onClick={reload} className="glass mx-5 mt-16 min-h-12 rounded-2xl text-sm">
          {t.common.error} {t.common.retry}
        </button>
      </main>
    );
  }
  if (!quiz) return <p className="mt-24 text-center text-muted">{t.common.loading}</p>;

  const total = quiz.questions.length;
  const question = quiz.questions[index];
  const picked = answers[index] ?? null;
  const done = answers.filter((a) => a !== null).length;
  const isLast = index === total - 1;

  // 选择和切题分开，返回修改时没有延迟跳题。
  const choose = (option: number) => {
    const current = index;
    setAnswers((prev) => {
      const next = [...prev];
      next[current] = option;
      return next;
    });

  };

  const finish = async () => {
    if (answers.length < total || answers.some((a) => a === null)) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await api<QuizResult>(`/quizzes/${slug}/attempts`, { method: "POST", body: { answers, version: quiz.version }, locale });
      scratch.set(`quizResult.${slug}`, result.saved ? { saved: true, attemptId: result.attemptId } : result);
      router.push(href(`/quiz/${slug}/result`));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={quiz.title} backHref={href(`/quiz/${slug}`)} confirmLeave={done > 0 ? t.quiz.leave : undefined} />
      <div className="flex flex-1 flex-col gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-muted">{fmt(t.quiz.progress, { i: index + 1, n: total })}</span>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-[var(--line)]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
          >
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--primary-from),var(--primary-to))] transition-all" style={{ width: `${(done / total) * 100}%` }} />
          </div>
        </div>

        {/* 换题时旧题立即卸载，避免淡出期间被点到 */}
        <motion.fieldset
            key={question.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col gap-3"
          >
            <legend className="serif mb-3 text-[22px] font-bold leading-9">{question.prompt}</legend>
            {question.options.map((option, i) => (
              <button
                key={option.label}
                type="button"
                disabled={busy} aria-pressed={picked === i}
                onClick={() => choose(i)}
                className={`glass min-h-16 rounded-[20px] px-5 py-3 text-left text-[16px] leading-6 transition ${
                  picked === i ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""
                }`}
              >
                {option.label}
              </button>
            ))}
        </motion.fieldset>

        {failed && (
          <p role="alert" className="text-sm text-danger">
            {t.common.error}
          </p>
        )}

        <div className="mt-auto grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={busy || index === 0} className="btn-ghost glass">
            {t.quiz.prev}
          </button>
          {isLast ? (
            <button type="button" onClick={finish} disabled={busy || done < total} className="btn-primary !text-base">
              {t.quiz.finish}
            </button>
          ) : (
            <button type="button" onClick={() => setIndex((i) => i + 1)} disabled={picked === null} className="btn-primary !text-base">
              {t.quiz.next}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
