"use client";

import { quizFlow } from "@/i18n/quizFlow";
import { useSession } from "@/lib/session";
import { draftKey, restoreQuiz } from "@/lib/quizDraft";
import { scratch, useBrowserValue } from "@/lib/hooks";
import { care } from "@/i18n/care";
import { SmallStep } from "@/components/SmallStep";
import Link from "next/link";
import { Arrow, Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { formatDate, useApi } from "@/lib/hooks";
import type { QuizDetail } from "@/lib/types";

/** initial 是服务端已经取到的内容，搜索引擎和刚打开的人直接看到。登录的人再取一次，才知道上次什么时候做过 */
export function QuizIntro({ slug, initial, faq }: { slug: string; initial: QuizDetail | null; /** 这套测评常被问到的一个问题 */ faq?: readonly [question: string, answer: string] }) {
  const { t, href, locale } = useI18n();
  const {ready,user} = useSession();
  const c = quizFlow[locale];
  const raw = useBrowserValue(()=>scratch.raw(draftKey(slug)));
  const { data, error, loading, reload } = useApi<QuizDetail>(ready && (user || !initial) ? `/quizzes/${slug}` : null, locale, String(user?.id));
  const quiz = data ?? initial;
  const draft = quiz && restoreQuiz(raw,quiz,user?.id??null);

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.quiz.intro} heading={!quiz} backHref={href("/explore#assess")} />
      {loading && !quiz && <p className="mt-20 text-center text-muted">{t.common.loading}</p>}
      {error && !quiz && (
        <button type="button" onClick={reload} className="glass mx-5 mt-16 min-h-12 rounded-2xl text-sm">
          {t.common.error} {t.common.retry}
        </button>
      )}
      {quiz && (
        <div className="flex flex-1 flex-col gap-4 px-5">
          <div className="flex items-center gap-4">
            <span className="serif glass-strong flex size-16 shrink-0 items-center justify-center rounded-[20px] text-[28px] font-bold text-accent">
              {quiz.glyph}
            </span>
            <div>
              <h1 className="serif text-[24px] font-bold">{quiz.title}</h1>
              <p className="text-[13px] text-muted">
                {quiz.direction} · {quiz.topic} · {quiz.version}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            {[fmt(t.common.questions, { n: quiz.questionCount }), fmt(t.common.minutes, { n: quiz.minutes }), t.common.free].map((v) => (
              <span key={v} className="glass rounded-2xl py-3 text-[15px] font-semibold">
                {v}
              </span>
            ))}
          </div>

          <p className="text-[15px] leading-7">{quiz.intro}</p>

          {draft && <Link href={href(`/quiz/${slug}/take`)} className="glass-strong flex min-h-14 items-center justify-between rounded-2xl px-4 text-sm text-tab">
            <span>{fmt(c.done,{n:draft.answers.length,total:quiz.questionCount})}</span>
            <strong>{c.resume}<Arrow /></strong>
          </Link>}
          <section className="rounded-[20px] bg-[var(--chip-on)] px-4 py-3 text-sm leading-6">
            <h2 className="font-semibold">{c.how}</h2>
            <p>{quiz.kind==="SCALE"?c.scaleHow:c.scenario}</p><p className="mt-1 text-xs leading-5 text-muted">{c.draft}</p>
          </section>
          {quiz.dimensions.length>0 && <section aria-labelledby="dims" className="flex flex-col gap-2">
            <h2 id="dims" className="text-[15px] font-semibold">{c.dims}</h2>
            <dl className="glass divide-y divide-line rounded-[20px] px-4">
              {quiz.dimensions.map(d=><div key={d.label} className="py-3">
                <dt className="text-[15px] font-semibold">{d.label}</dt>
                <dd className="text-[13px] leading-6 text-muted">{d.about}</dd>
              </div>)}
            </dl>
          </section>}
          <section aria-labelledby="get" className="flex flex-col gap-1.5">
            <h2 id="get" className="text-[15px] font-semibold">
              {t.quiz.youGet}
            </h2>
            {(quiz.kind==="SCALE" ? c.scaleGet : [t.quiz.get1, t.quiz.get2, t.quiz.get3]).map((line) => (
              <p key={line} className="flex gap-2 text-[14px] leading-6 text-muted">
                <Icon name="check" size={16} className="mt-1 shrink-0 text-accent" />
                {line}
              </p>
            ))}
          </section>

          {faq && <section aria-labelledby="faq" className="flex flex-col gap-1.5">
            <h2 id="faq" className="text-[15px] font-semibold leading-6 [&:lang(ko)]:break-keep">{faq[0]}</h2>
            <p className="text-[14px] leading-7 text-muted">{faq[1]}</p>
          </section>}

          <section aria-labelledby="review" className="glass rounded-[20px] px-4 py-3">
            <h2 id="review" className="text-[14px] font-semibold">
              {t.quiz.reviewer}
            </h2>
            {quiz.reviewer ? (
              <p className="mt-1 text-[14px] leading-6">
                {quiz.reviewer.name}「{quiz.reviewer.qualification}」 · {quiz.reviewer.reviewedOn}
              </p>
            ) : (
              <p className="mt-1 text-[13px] leading-6 text-danger">{t.quiz.reviewPending}</p>
            )}
          </section>

          <p className="flex gap-2 rounded-[18px] bg-[var(--chip-on)] px-4 py-3 text-[13px] leading-6 text-muted">
            <Icon name="lock" size={16} className="mt-1 shrink-0" />
            {care[locale].retention}
          </p>
          <p className="text-[13px] leading-6 text-soft">{t.quiz.notDiagnosis}</p>
          {quiz.source && <p className="text-[13px] leading-6 text-soft"><strong className="font-semibold">{c.source}</strong> · {quiz.source}</p>}

          {quiz.lastAttemptAt && (
            <Link href={href(`/quiz/${slug}/history`)} className="glass flex min-h-13 items-center justify-between rounded-[18px] px-4 text-[14px]">
              <span>{fmt(t.quiz.lastDone, { date: formatDate(quiz.lastAttemptAt, locale) })}</span>
              <span className="flex items-center text-tab">
                {t.quiz.history}
                <Icon name="chevronRight" size={16} />
              </span>
            </Link>
          )}

          <SmallStep area={quiz.area} quick quiz={quiz.title} back={`/quiz/${slug}`} />
          <div className="sticky bottom-0 z-10 mt-auto bg-gradient-to-t from-bg via-bg/90 to-transparent pt-5 pb-[max(12px,env(safe-area-inset-bottom))]">
            <Link href={href(`/quiz/${slug}/take`)} className="btn-primary w-full">
              {draft?c.resume:fmt(t.quiz.start, { n: quiz.questionCount })}
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
