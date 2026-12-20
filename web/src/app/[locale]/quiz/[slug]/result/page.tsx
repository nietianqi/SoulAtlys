"use client";
import { QuizSteps } from "@/components/QuizReview";
import { quizFlow } from "@/i18n/quizFlow";
import { pause } from "@/i18n/pause";

import { care } from "@/i18n/care";
import { SmallStep } from "@/components/SmallStep";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { parse, scratch, useApi, useBrowserValue } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import type { ShareDraft } from "@/lib/talk";
import type { Feedback, FeedbackReason, QuizDetail, QuizResult } from "@/lib/types";

const feedbackKeys: Feedback[] = ["HELPFUL", "NEUTRAL", "NOT_HELPFUL"];

export default function QuizResultPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = care[locale];
  const flow = quizFlow[locale];
  const raw = useBrowserValue(() => scratch.raw(`quizResult.${slug}`));
  const stored = useMemo(() => raw === undefined ? undefined : parse<QuizResult>(raw), [raw]);
  // 登录结果必须重新鉴权。旧缓存、删除、换号或请求失败都不能回退显示历史答案。
  const fresh = useApi<QuizResult>(stored?.saved && user ? `/quiz-attempts/${stored.attemptId}` : null, locale);
  const result = stored?.saved ? (fresh.data?.slug === slug && fresh.data.attemptId === stored.attemptId ? fresh.data : null) : stored;
  const quiz = useApi<QuizDetail>(features.services ? `/quizzes/${slug}` : null, locale);
  type Vote = { value: Feedback; reason: FeedbackReason | null; version: number };
  const [confirmed, setConfirmed] = useState<Vote | null>(null);
  const [failed, setFailed] = useState<Vote | null>(null);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const feedback = confirmed?.value ?? result?.feedback ?? null;
  const reason = confirmed ? confirmed.reason : result?.feedbackReason;
  if (!ready || result === undefined || fresh.loading) return null;
  if (fresh.error && (!fresh.error.status || fresh.error.status >= 500)) {
    return <main className="p-6"><button className="btn-ghost glass" onClick={fresh.reload}>{t.common.error} {t.common.retry}</button></main>;
  }

  if (result === null) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.quiz.resultTitle} backHref={href(`/quiz/${slug}`)} />
        <div className="mx-5 mt-16 flex flex-col items-center gap-4 text-center">
          <p className="text-muted">{t.quiz.expired}</p>
          <Link href={href(`/quiz/${slug}/take`)} className="btn-primary">
            {t.quiz.redo}
          </Link>
        </div>
      </main>
    );
  }

  const max = Math.max(1, result.basis.length);
  const tied = result.top.length > 1;

  const sendFeedback = async (value: Feedback, reason: FeedbackReason | null = null) => {
    if (busy) return;
    const vote = { value, reason, version: confirmed?.version ?? result.feedbackVersion ?? 0 };
    setBusy(true);
    setFailed(null);
    try {
      const saved = await api<Vote>(`/quiz-attempts/${result.attemptId}/feedback`, { method: "PUT", body: vote });
      setConfirmed(saved);
      if (!result.saved) scratch.set(`quizResult.${slug}`, {
        ...result, feedback: saved.value, feedbackReason: saved.reason, feedbackVersion: saved.version,
      });
    } catch (e) {
      if (e instanceof ApiError && e.code === "FEEDBACK_CHANGED") setConflict(true);
      else setFailed(vote);
    } finally { setBusy(false); }
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.quiz.resultTitle} backHref={href("/explore#assess")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <QuizSteps step={2}/>
        <div>
          <h2 className="serif text-[26px] font-bold">{result.title}</h2>
          <p className="text-[13px] text-muted">{result.version}</p>
        </div>

        <section aria-labelledby="counts" className="glass rounded-[24px] px-5 py-4">
          <h3 id="counts" className="text-[13px] text-muted">
            {t.quiz.counts}
            {tied && <span className="ml-2 rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[11px]">{t.quiz.tie}</span>}
          </h3>
          {/* 一个网格放所有行：做法名那列按最长的名字定宽（最多 55%），各语言的进度条都对齐 */}
          <ul className="mt-3 grid grid-cols-[fit-content(55%)_1fr_auto] items-center gap-3 text-[15px]">
            {result.counts.map((c) => (
              <li key={c.key} className="contents">
                <span className={result.top.includes(c.key) ? "font-semibold" : ""}>{c.label}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-[var(--line)]">
                  <span
                    className="block h-full rounded-full bg-[linear-gradient(90deg,var(--primary-from),var(--primary-to))]"
                    style={{ width: `${(c.count / max) * 100}%` }}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">{c.count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] leading-6 text-muted">{flow.explain}</p>
          <details className="mt-3 text-[14px]">
            <summary className="min-h-11 cursor-pointer content-center text-tab">{t.quiz.basis}</summary>
            <ol className="mt-1 flex flex-col gap-2 text-[13px] leading-6 text-muted">
              {result.basis.map((b, i) => (
                <li key={b.question}>
                  {i + 1}. {b.question} → {b.choice}（{b.behavior}）
                </li>
              ))}
            </ol>
          </details>
        </section>

        <section className="glass-strong rounded-[24px] px-5 py-4">
          <h3 className="flex items-center gap-2 text-[13px] text-muted">
            <Icon name="sparkle" size={12} className="text-accent" />
            {t.quiz.observation}
          </h3>
          <p className="serif mt-1 text-[18px] font-semibold leading-8">{result.observation}</p>
          <h3 className="mt-3 text-[13px] text-muted">{t.quiz.condition}</h3>
          <p className="mt-1 text-[14px] leading-6">{result.condition}</p>
        </section>
        <p className="text-[13px] leading-6 text-soft">{t.quiz.notDiagnosis}</p>
        <p className="text-sm leading-6 text-muted">{flow.suggestion}</p>
        <SmallStep key={result.attemptId} tip={result.tip} />

        {(features.services || (features.community && result.saved)) && (
          <div className="flex flex-col gap-2">
            {features.services && quiz.data && (
              <section className="glass rounded-[22px] p-4">
                <h3 className="font-semibold">{t.quiz.talk}</h3>
                <p className="my-2 text-[13px] leading-6 text-muted">{c.match}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["LISTENER", "COUNSELOR"] as const).map(kind => (
                    <Link key={kind} href={href(`/talk?kind=${kind}&direction=${quiz.data!.area}&source=QUIZ`)}
                      className="btn-ghost glass-strong !px-2 !text-sm">{kind === "LISTENER" ? t.talk.listen : t.talk.counsel}</Link>
                  ))}
                </div>
              </section>
            )}
            {features.community && result.saved && (
              <Link
                href={href("/community/new?attach=QUIZ")}
                onClick={() => scratch.set("communityCard", { kind: "QUIZ", attemptId: result.attemptId, label: result.title } satisfies ShareDraft)}
                className="glass flex min-h-13 items-center gap-3 rounded-[18px] px-4 text-[14px]"
              >
                <Icon name="people" size={18} />
                <span className="flex-1">{t.quiz.share}</span>
                <Icon name="chevronRight" size={16} />
              </Link>
            )}
          </div>
        )}

        {result.saved && user ? (
          <Link href={href(`/quiz/${slug}/history`)} className="glass flex min-h-13 items-center justify-between rounded-[18px] px-4 text-[14px]">
            {t.quiz.history}
            <Icon name="chevronRight" size={16} />
          </Link>
        ) : (
          <p className="rounded-[18px] bg-[var(--chip-on)] px-4 py-3 text-[13px] leading-6 text-muted">
            {t.quiz.guestNote}{" "}
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/quiz/${slug}`)} className="text-tab underline">
              {t.login.submit}
            </Link>
          </p>
        )}

        <Link href={href("/pause")} className="glass flex min-h-14 items-center rounded-[22px] px-5">{pause[locale].title} · {pause[locale].reflect} ›</Link>
        <section aria-labelledby="fb" className="flex flex-col gap-2 border-t border-[var(--line)] pt-4">
          <h3 id="fb" className="text-[14px] font-semibold">
            {t.quiz.feedbackQ}
          </h3>
          <div role="radiogroup" aria-labelledby="fb" className="grid grid-cols-3 gap-2">
            {feedbackKeys.map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={feedback === key}
                disabled={busy || conflict} onClick={() => sendFeedback(key)}
                className={`glass min-h-11 rounded-full text-[14px] ${feedback === key ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}
              >
                {t.quiz[key]}
              </button>
            ))}
          </div>
          {feedback === "NOT_HELPFUL" && (
            <fieldset className="flex flex-wrap gap-2" disabled={busy || conflict}>
              <legend className="mb-2 text-xs text-muted">{c.why}</legend>
              {(["SITUATION", "DIFFICULT", "UNCLEAR", "OTHER"] as const).map(r => (
                <button key={r} type="button" aria-pressed={reason === r}
                  className="glass min-h-11 rounded-full px-3 text-sm aria-pressed:ring-2 aria-pressed:ring-tab"
                  onClick={() => sendFeedback("NOT_HELPFUL", reason === r ? null : r)}>{c[r]}</button>
              ))}
            </fieldset>
          )}
          {conflict ? <button className="min-h-11 text-danger" onClick={() => window.location.reload()}>{c.changed}</button>
            : failed ? <div role="alert" className="text-sm text-danger">{c.failed}
                <button className="min-h-11 px-2 underline" onClick={() => sendFeedback(failed.value, failed.reason)}>{t.common.retry}</button></div>
            : feedback && !busy && <p role="status" className="text-[12px] text-soft">{t.quiz.feedbackThanks}</p>}
        </section>

        <Link className="btn-primary px-2 text-base tracking-normal" href={href("/explore#assess")}>{flow.end}</Link>
        <div className="flex items-center justify-center gap-6 text-[14px]">
          <Link href={href(`/quiz/${slug}/take`)} className="min-h-11 content-center text-muted">
            {t.quiz.redo}
          </Link>
          <Link href={href("/help")} className="min-h-11 content-center text-danger">
            {t.common.help}
          </Link>
        </div>
      </div>
    </main>
  );
}
