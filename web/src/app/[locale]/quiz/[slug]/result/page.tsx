"use client";
import { QuizSteps } from "@/components/QuizReview";
import { ShareResult } from "@/components/quiz/ShareResult";
import { StudyConsent } from "@/components/quiz/StudyConsent";
import { quizFlow } from "@/i18n/quizFlow";
import { pause } from "@/i18n/pause";
import { portrait } from "@/i18n/portrait";
import { quizResult } from "@/i18n/quizResult";
import { care } from "@/i18n/care";
import { SmallStep } from "@/components/SmallStep";
import { ReportOffer } from "@/components/unlock/ReportOffer";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Arrow, Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { parse, scratch, useApi, useBrowserValue } from "@/lib/hooks";
import { keepResults, type GuestQuizResult } from "@/lib/guestQuiz";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import type { ShareDraft } from "@/lib/talk";
import type { Feedback, FeedbackReason, QuizDetail, QuizReading, QuizResult } from "@/lib/types";

const feedbackKeys: Feedback[] = ["HELPFUL", "NEUTRAL", "NOT_HELPFUL"];

export default function QuizResultPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = care[locale];
  const flow = quizFlow[locale];
  const mine = portrait[locale];
  const words = quizResult[locale];
  const [keeping, setKeeping] = useState<"idle" | "busy" | "failed">("idle");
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
  const [tip, setTip] = useState<string | null>(null);
  const action = useRef<HTMLElement>(null);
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
  const scaled = result.kind === "SCALE";
  const readings = result.readings ?? [];
  // 情境测评的首选做法已经写在“一个具体观察”里，这里只补其他做法；并列时全部列出
  const approaches = scaled ? [] : readings.filter(r => tied || !result.top.includes(r.key));
  const standout = scaled && result.top.length === 1 ? readings.find(r => r.key === result.top[0]) : undefined;
  // 只突出一个做法，其他的收起来，点一下就换成它
  const step = tip ?? result.tip;
  const otherSteps = readings.filter(r => r.tip !== step);
  const takeTip = (text: string) => {
    setTip(text);
    action.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  // 登录时没连上，结果还留在标签页里，可以在这里补存
  const keep = async () => {
    if (keeping === "busy") return;
    setKeeping("busy");
    setKeeping(await keepResults([result as GuestQuizResult]) ? "idle" : "failed");
  };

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
      <TopBar title={t.quiz.resultTitle} backHref={href("/explore#assess")} right={<>
        <ShareResult key={result.attemptId} result={result}>
          {features.community && result.saved && (
            <Link href={href("/community/new?attach=QUIZ")} className="flex min-h-11 items-center gap-2 text-[14px] text-tab"
              onClick={() => scratch.set("communityCard", { kind: "QUIZ", attemptId: result.attemptId, label: result.title } satisfies ShareDraft)}>
              <Icon name="people" size={17} />{t.quiz.share}<Arrow />
            </Link>
          )}
        </ShareResult>
        <Link href={href("/help")} aria-label={t.common.help} className="flex size-11 items-center justify-center rounded-full"><Icon name="lifebuoy" size={21} /></Link>
      </>} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <QuizSteps step={2}/>
        <div>
          <h2 className="serif text-[26px] font-bold">{result.title}</h2>
          <p className="text-[13px] text-muted">{result.version}</p>
        </div>

        <section className="glass-strong rounded-[24px] px-5 py-4">
          <h3 className="flex items-center gap-2 text-[13px] text-muted">
            <Icon name="sparkle" size={12} className="text-accent" />
            {standout ? `${flow.standout} · ${standout.label}` : t.quiz.observation}
          </h3>
          <p className="serif mt-1 text-[18px] font-semibold leading-8">{result.observation}</p>
          <h3 className="mt-3 text-[13px] text-muted">{t.quiz.condition}</h3>
          <p className="mt-1 text-[14px] leading-6">{result.condition}</p>
        </section>

        <section aria-labelledby="counts" className="glass rounded-[24px] px-5 py-4">
          <h3 id="counts" className="text-[13px] text-muted">
            {scaled ? flow.profile : t.quiz.counts}
            {tied && !scaled && <span className="ml-2 rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[12px]">{t.quiz.tie}</span>}
          </h3>
          {/* 一个网格放所有行：做法名那列按最长的名字定宽（最多 55%），各语言的进度条都对齐 */}
          {scaled ? <ul className="mt-3 flex flex-col gap-4">
            {readings.map(r => <ScaleRow key={r.key} reading={r} strong={result.top.includes(r.key)}/>)}
          </ul> : <ul className="mt-3 grid grid-cols-[fit-content(55%)_1fr_auto] items-center gap-3 text-[15px]">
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
          </ul>}
          <p className="mt-4 text-[13px] leading-6 text-muted">{scaled ? flow.scaleExplain : flow.explain}</p>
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

        {scaled && <section aria-labelledby="readings" className="flex flex-col gap-3">
          <h3 id="readings" className="px-1 text-[17px] font-semibold">{flow.readings}</h3>
          {readings.filter(r => r !== standout).map(r => <article key={r.key} className="glass rounded-[22px] px-5 py-4">
            <h4 className="flex flex-wrap items-baseline gap-x-2 text-[16px] font-semibold">{r.label}
              <span className="text-[13px] font-medium text-tab">{r.position}</span></h4>
            <p className="mt-2 text-[15px] leading-7">{r.observation}</p>
            <p className="mt-1 text-[14px] leading-6 text-muted">{r.condition}</p>
          </article>)}
        </section>}
        {approaches.length > 0 && <section aria-labelledby="approaches" className="glass rounded-[24px] px-5 pt-4 pb-1">
          <h3 id="approaches" className="text-[15px] font-semibold">{tied ? flow.each : flow.others}</h3>
          <div className="divide-y divide-line">
            {approaches.map(r => <article key={r.key} className="py-3">
              <h4 className="flex justify-between gap-3 text-[15px] font-semibold">{r.label}
                <span className="shrink-0 text-[13px] font-medium tabular-nums text-muted">{r.count} / {max}</span></h4>
              <p className="mt-1 text-[14px] leading-6 text-muted">{r.condition}</p>
            </article>)}
          </div>
        </section>}

        <section ref={action} aria-labelledby="step" className="flex flex-col gap-2">
          <h3 id="step" className="px-1 text-[17px] font-semibold">{words.step}</h3>
          <p aria-live="polite" className="glass-strong rounded-[22px] px-5 py-4 text-[16px] leading-7">{step}</p>
          <SmallStep key={result.attemptId + step} tip={step} label={flow.use} quiz={result.title} back={`/quiz/${slug}/result`} />
          {otherSteps.length > 0 && <Fold title={words.others}>
            <ul className="divide-y divide-line">
              {otherSteps.map(r => <li key={r.key}>
                <button type="button" onClick={() => takeTip(r.tip)} className="flex min-h-11 w-full flex-col gap-0.5 py-3 text-left">
                  <span className="text-[13px] text-muted">{r.label}</span>
                  <span className="text-[14px] leading-6">{r.tip}</span>
                </button>
              </li>)}
            </ul>
          </Fold>}
        </section>

        <ReportOffer slug={slug} attempt={result.saved ? result.attemptId : null}/>
        <p className="text-[13px] leading-6 text-soft">{t.quiz.notDiagnosis}</p>
        {result.source && <p className="text-[13px] leading-6 text-soft"><strong className="font-semibold">{flow.source}</strong> · {result.source}</p>}

        {!user ? (
          <p className="rounded-[18px] bg-[var(--chip-on)] px-4 py-3 text-[13px] leading-6 text-muted">
            {t.quiz.guestNote}{" "}
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/quiz/${slug}/result`)} className="text-tab underline">
              {t.login.submit}
            </Link>
          </p>
        ) : !result.saved && (
          <section className="flex flex-col gap-2 rounded-[18px] bg-[var(--chip-on)] px-4 py-3">
            <p className="text-[13px] leading-6 text-muted">{mine.keepHint}</p>
            <button type="button" disabled={keeping === "busy"} onClick={keep} className="btn-ghost glass">{mine.keep}</button>
            {keeping === "failed" && <p role="alert" className="text-[13px] text-danger">{t.common.error}</p>}
          </section>
        )}
        {features.study && result.saved && typeof result.study === "boolean" && <StudyConsent key={`study-${result.attemptId}`} attempt={result.attemptId} agreed={result.study} />}

        <div className="flex flex-col gap-2">
          {features.services && quiz.data && <Fold title={t.quiz.talk}>
            <p className="text-[13px] leading-6 text-muted">{c.match}</p>
            <div className="grid grid-cols-2 gap-2 py-3">
              {(["LISTENER", "COUNSELOR"] as const).map(kind => (
                <Link key={kind} href={href(`/talk?kind=${kind}&direction=${quiz.data!.area}&source=QUIZ`)}
                  className="btn-ghost glass-strong !px-2 !text-sm">{kind === "LISTENER" ? t.talk.listen : t.talk.counsel}</Link>
              ))}
            </div>
          </Fold>}
          <Fold title={words.more}>
            <nav aria-label={words.more} className="flex flex-col divide-y divide-line text-[14px]">
              {[
                ...(result.saved && user ? [[`/quiz/${slug}/history`, t.quiz.history], ["/portrait", mine.title]] : []),
                [`/quiz/${slug}/take`, t.quiz.redo],
                ["/pause", `${pause[locale].title} · ${pause[locale].reflect}`],
              ].map(([path, label]) => (
                <Link key={path} href={href(path)} className="flex min-h-12 items-center justify-between gap-3">
                  {label}
                  <Icon name="chevronRight" size={16} className="shrink-0" />
                </Link>
              ))}
            </nav>
            <section aria-labelledby="fb" className="flex flex-col gap-2 border-t border-line pb-3 pt-4">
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
          </Fold>
        </div>

        {result.next && <Link href={href(`/quiz/${result.next.slug}`)} className="glass flex min-h-14 items-center gap-3 rounded-[18px] px-4 py-3 text-[14px]">
          <Icon name="compass" size={18} className="shrink-0 text-tab"/>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5"><small className="text-muted">{mine.next}</small>
            <span className="text-[15px] font-semibold">{result.next.title} · {fmt(t.common.questions, { n: result.next.questionCount })}</span>
            {result.next.note && <span className="text-[13px] leading-5 text-muted">{result.next.note}</span>}</span>
          <Icon name="chevronRight" size={16}/>
        </Link>}
        <Link className="btn-ghost glass px-2" href={href("/explore#assess")}>{flow.end}</Link>
      </div>
    </main>
  );
}

/** 不常用的内容先收起来，点了才展开 */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group glass rounded-[20px] px-4">
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 text-[15px] font-semibold">
        <span className="flex-1">{title}</span>
        <Icon name="chevronRight" size={16} className="shrink-0 transition group-open:rotate-90" />
      </summary>
      {children}
    </details>
  );
}

/** 一个维度在 1–5 上的位置。中间的色带是“居中”的范围（2.5–3.5） */
function ScaleRow({ reading: r, strong }: { reading: QuizReading; strong: boolean }) {
  const score = r.score ?? 3;
  return <li>
    <div className="flex items-baseline justify-between gap-3 text-[15px]">
      <span className={strong ? "font-semibold" : ""}>{r.label}
        <span className="ml-2 text-[13px] text-tab">{r.position}</span></span>
      <span className="shrink-0 font-semibold tabular-nums">{score.toFixed(1)}<small className="font-normal text-muted"> / 5</small></span>
    </div>
    <div aria-hidden className="relative mx-2 my-2.5 h-2 rounded-full bg-[var(--line)]">
      <span className="absolute inset-y-0 left-[37.5%] w-1/4 bg-[var(--chip-on)]"/>
      <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-tab ring-2 ring-bg"
        style={{ left: `${((score - 1) / 4) * 100}%` }}/>
    </div>
    <div aria-hidden className="flex justify-between gap-4 text-[12px] text-muted"><span>{r.low}</span><span className="text-right">{r.high}</span></div>
  </li>;
}
