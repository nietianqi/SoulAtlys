"use client";

import { care } from "@/i18n/care";
import { quizFlow } from "@/i18n/quizFlow";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Icon } from "@/components/icons";
import { Trend } from "@/components/quiz/Trend";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { QuizHistory } from "@/lib/types";

export default function QuizHistoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const history = useApi<QuizHistory>(user ? `/quizzes/${slug}/attempts` : null, locale);

  const [removing,setRemoving]=useState(false);
  const [failed,setFailed]=useState(false);
  const remove = async (id: number) => {
    if (!window.confirm(t.quiz.deleteConfirm)) return;
    setRemoving(true);
    setFailed(false);
    try {
      await api(`/quiz-attempts/${id}`, { method: "DELETE" });
      if (scratch.get<{ attemptId: number }>(`quizResult.${slug}`)?.attemptId === id) scratch.remove(`quizResult.${slug}`);
      history.reload();
    } catch { setFailed(true); } finally { setRemoving(false); }
  };

  const flow = quizFlow[locale];
  const scaled = history.data?.kind === "SCALE";
  const change = (diff: number) => (diff > 0 ? fmt(t.quiz.more, { n: diff }) : diff < 0 ? fmt(t.quiz.less, { n: -diff }) : t.quiz.same);

  // 维度测评比较的是一位小数的平均分，按显示出来的数相减，避免四舍五入后对不上
  const shift = (before: number, after: number) => {
    const diff = Math.round((after - before) * 10) / 10;
    return diff ? fmt(diff > 0 ? flow.up : flow.down, { n: Math.abs(diff).toFixed(1) }) : t.quiz.same;
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.quiz.history} backHref={href(`/quiz/${slug}`)} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <div className="mt-10 flex flex-col items-center gap-4 text-center">
            <p className="text-muted">{t.quiz.loginToSee}</p>
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/quiz/${slug}/history`)} className="btn-primary">
              {t.login.submit}
            </Link>
          </div>
        )}
        {failed && <p role="alert" className="text-danger">{t.common.error}</p>}
        {history.error && <button className="btn-ghost glass" onClick={history.reload}>{t.common.error} · {t.common.retry}</button>}
        {history.loading && <p className="mt-16 text-center text-muted">{t.common.loading}</p>}

        {history.data?.comparison && (
          <section aria-labelledby="cmp" className="flex flex-col gap-2">
            <h2 id="cmp" className="text-[15px] font-semibold">
              {t.quiz.compare}
            </h2>
            <table className="glass w-full border-separate border-spacing-0 overflow-clip rounded-[20px] text-[14px]">
              <thead>
                <tr className="text-[12px] text-muted">
                  <th scope="col" className="w-[34%] border-b border-[var(--line)] px-3 py-2.5 text-left font-medium">
                    {scaled ? flow.dim : t.quiz.behavior}
                  </th>
                  <th scope="col" className="w-[22%] border-b border-[var(--line)] px-2 py-2.5 text-center font-medium">
                    {formatDate(history.data.comparison.previousAt, locale)}
                  </th>
                  <th scope="col" className="w-[22%] border-b border-[var(--line)] bg-[var(--chip-on)] px-2 py-2.5 text-center font-semibold text-tab">
                    {formatDate(history.data.comparison.currentAt, locale)}
                  </th>
                  <th scope="col" className="w-[22%] border-b border-[var(--line)] px-2 py-2.5 text-left font-medium">
                    {t.quiz.change}
                  </th>
                </tr>
              </thead>
              <tbody>
                {history.data.comparison.rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row" className="border-b border-[var(--line)] px-3 py-2.5 text-left font-normal">
                      {r.label}
                    </th>
                    <td className="border-b border-[var(--line)] px-2 py-2.5 text-center tabular-nums text-muted">{r.beforeScore?.toFixed(1) ?? r.before}</td>
                    <td className="border-b border-[var(--line)] bg-[var(--chip-on)] px-2 py-2.5 text-center font-semibold tabular-nums text-tab">
                      {r.afterScore?.toFixed(1) ?? r.after}
                    </td>
                    <td className="border-b border-[var(--line)] px-2 py-2.5">{r.beforeScore !== null && r.afterScore !== null ? shift(r.beforeScore, r.afterScore) : change(r.diff)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[13px] leading-6 text-muted">{scaled ? flow.scaleCompare : t.quiz.compareNote}</p>
          </section>
        )}

        {history.data && <Trend history={history.data} />}

        {history.data && (
          <section aria-labelledby="all" className="flex flex-col">
            <h2 id="all" className="mb-1 text-[15px] font-semibold">
              {t.quiz.all}
            </h2>
            {history.data.attempts.length === 0 && <p className="text-[14px] text-muted">{t.quiz.noHistory}</p>}
            {history.data.attempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 border-b border-[var(--line)] py-3">
                <span className="flex flex-col">
                  <span className="text-[15px] font-medium">{formatDate(a.createdAt, locale)}</span>
                  <span className="text-[12px] text-muted">
                    {a.version} · {a.counts.map((c) => `${c.label} ${c.score?.toFixed(1) ?? c.count}`).join(" · ")}
                  </span>
                  {a.comparable && (
                    <Link className="min-h-11 content-center text-sm text-tab" href={href(`/quiz/${slug}/result`)}
                      onClick={() => scratch.set(`quizResult.${slug}`, { saved: true, attemptId: a.id })}>{care[locale].history}</Link>
                  )}
                  {!a.comparable && <span className="text-[12px] text-danger">{t.quiz.versionDiff}</span>}
                </span>
                <button type="button" disabled={removing||history.loading} onClick={() => remove(a.id)} aria-label={t.common.delete} className="flex size-11 shrink-0 items-center justify-center text-danger">
                  <Icon name="trash" size={18} />
                </button>
              </div>
            ))}
            <p className="mt-3 flex gap-2 text-[12px] leading-5 text-soft">
              <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
              {t.common.privateOnly}
            </p>
          </section>
        )}

        {user && (
          <Link href={href(`/quiz/${slug}/take`)} className="btn-primary mt-2">
            {t.quiz.redo}
          </Link>
        )}
      </div>
    </main>
  );
}
