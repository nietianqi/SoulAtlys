"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { fmt, useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";
import type { QuizSummary } from "@/lib/types";

/** 在日生活方向一共几套测评，还没取到时按这个数留位置 */
const TOTAL = 5;

/** 在日生活方向里开放的测评；写了 only 就只放那一套。一套都没开放时不显示；还没取到时先占着位置，免得下面的内容往下跳 */
export function JapanQuizzes({ title, only }: { title: string; only?: string }) {
  const { t, href, locale } = useI18n();
  const { data, loading } = useApi<QuizSummary[]>("/quizzes", locale);
  const quizzes = data?.filter((q) => q.open && (only ? q.slug === only : q.area === "JAPAN_LIFE")) ?? [];
  if (loading) {
    return (
      <div className="invisible flex flex-col gap-2.5">
        <p className="serif px-1 text-lg font-semibold">{title}</p>
        {Array.from({ length: only ? 1 : TOTAL }, (_, i) => <span key={i} className="min-h-[72px]" />)}
      </div>
    );
  }
  if (!quizzes.length) return null;
  return (
    <section aria-labelledby="japan-quizzes" className="flex flex-col gap-2.5">
      <h2 id="japan-quizzes" className="serif px-1 text-lg font-semibold">{title}</h2>
      {quizzes.map((q) => (
        <Link key={q.slug} href={href(`/quiz/${q.slug}`)} className="glass flex min-h-[72px] items-center gap-3 rounded-[22px] px-4 py-3">
          <span className="serif grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--chip-on)] text-lg text-tab">{q.glyph}</span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="text-[16px]">{q.title}</b><span className="text-[13px] text-muted">{fmt(t.common.questions, { n: q.questionCount })} · {fmt(t.common.minutes, { n: q.minutes })} · {t.common.free}</span></span>
          <Icon name="chevronRight" size={18} className="shrink-0" />
        </Link>
      ))}
    </section>
  );
}
