"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { QuizReview, QuizSteps } from "@/components/QuizReview";
import { TopBar } from "@/components/shell/TopBar";
import { care } from "@/i18n/care";
import { fmt, useI18n } from "@/i18n/provider";
import { quizFlow } from "@/i18n/quizFlow";
import { api, ApiError } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { beginQuiz, draftKey, restoreQuiz, type QuizDraft } from "@/lib/quizDraft";
import { useSession } from "@/lib/session";
import type { QuizDetail, QuizResult } from "@/lib/types";
import { uuid } from "@/lib/uuid";

export default function QuizTakePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const { ready, user } = useSession();
  const visit = usePrivateVisit();
  const owner = user?.id ?? null;
  const { data, error, reload } = useApi<QuizDetail>(ready ? "/quizzes/"+slug : null, locale, String(owner));
  if (error) return <main>
    <TopBar title={t.quiz.intro} backHref={href("/explore#assess")}/>
    <button onClick={reload} className="glass mx-5 mt-16 min-h-12 rounded-2xl px-4">{t.common.error} {t.common.retry}</button>
  </main>;
  if (!data) return <p className="mt-24 text-center text-muted">{t.common.loading}</p>;
  return <Session key={[slug,owner,data.version,visit].join(":")} quiz={data} owner={owner}/>;
}

function Session({ quiz, owner }: { quiz: QuizDetail; owner: number | null }) {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const c = quizFlow[locale];
  const key = draftKey(quiz.slug);
  const intro = href("/quiz/"+quiz.slug);
  const [draft, setDraft] = useState(() => {
    const raw = scratch.raw(key);
    return raw ? restoreQuiz(raw, quiz, owner) : beginQuiz(quiz, owner, uuid());
  });
  const [failure, fail] = useState<"save" | "send" | "changed" | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const advancedAt = useRef(-Infinity);
  const heading = useRef<HTMLHeadingElement>(null);
  const exit = useRef<HTMLDialogElement>(null);
  const index = draft?.index;
  useEffect(() => {
    window.scrollTo(0,0);
    heading.current?.focus({preventScroll:true});
  }, [index]);

  function leave() {
    if (lock.current) return;
    if (draft && (draft.answers.length || draft.flags.some(Boolean))) exit.current?.showModal();
    else router.replace(intro);
  }
  function discard() {
    scratch.remove(key);
    exit.current?.close();
    router.replace(intro);
  }
  if (!draft || failure==="changed") return <main>
    <TopBar title={quiz.title} backHref={intro}/>
    <div className="grid gap-4 p-5">
      <p role="alert">{c.changed}</p>
      <button className="btn-primary" onClick={discard}>{c.restart}</button>
    </div>
  </main>;

  const { answers, flags, attemptKey } = draft;
  const total = quiz.questions.length;
  const current = draft.index;
  const question = quiz.questions[current];
  const reviewing = current === total;
  const complete = answers.length === total;
  const doingReview = complete && current < total-1;
  const picked = answers[current];
  const scaled = quiz.kind === "SCALE";
  function update(changes: Partial<QuizDraft>) {
    if (!draft || lock.current) return;
    const next = { ...draft, ...changes };
    try {
      scratch.set(key,next);
      setDraft(next);
      fail(null);
    } catch { fail("save"); }
  }
  function choose(i: number, at: number) {
    // 选完直接到下一题。忽略紧接着的第二次点击，免得双击替下一题作答。
    if (at - advancedAt.current < 300) return;
    advancedAt.current = at;
    const copy = answers.slice();
    copy[current] = i;
    update({ answers: copy, index: copy.length === total ? total : current + 1 });
  }
  async function finish() {
    if (lock.current || !complete || !reviewing) return;
    lock.current = true;
    setBusy(true);
    fail(null);
    try {
      const result = await api<QuizResult>("/quizzes/"+quiz.slug+"/attempts", {
        method:"POST", body:{ answers, version:quiz.version, attemptKey }, locale,
      });
      scratch.set("quizResult."+quiz.slug, result.saved ? { saved:true, attemptId:result.attemptId } : { ...result, answers });
      scratch.remove(key);
      router.replace(intro+"/result");
    } catch (e) {
      fail(e instanceof ApiError && ["QUIZ_VERSION_CHANGED","QUIZ_ATTEMPT_CHANGED"].includes(e.code) ? "changed" : "send");
      lock.current = false;
      setBusy(false);
    }
  }

  return <main className="flex min-h-dvh flex-col">
    <TopBar title={quiz.title} onBack={leave}/>
    <div className={"flex flex-1 flex-col gap-5 px-5"+(reviewing?"":" pb-[max(24px,env(safe-area-inset-bottom))]")}>
      <QuizSteps step={reviewing?1:0}/>
      {reviewing ? <>
        <h2 ref={heading} tabIndex={-1} className="serif text-2xl font-semibold outline-none">{c.review}</h2>
        <QuizReview disabled={busy} edit={index=>update({index})}
          rows={quiz.questions.map((q,i)=>({prompt:q.prompt,answer:q.options[answers[i]].label,flagged:flags[i]}))}/>
        <p className="flex gap-2 text-sm leading-6 text-muted"><Icon name="lock" size={16} className="mt-1 shrink-0"/>{care[locale].retention}</p>
      </> : <>
        <div>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-tab">{fmt(t.quiz.progress,{i:current+1,n:total})}</span>
            <button className="flex min-h-11 items-center gap-1 text-muted aria-pressed:text-accent"
              aria-pressed={flags[current]} onClick={()=>update({flags:flags.map((v,i)=>i===current?!v:v)})}>
              <Icon name={flags[current]?"check":"bookmark"} size={16}/>{flags[current]?c.marked:c.flag}
            </button>
          </div>
          <div role="progressbar" aria-label={fmt(c.done,{n:answers.length,total})} aria-valuemin={0} aria-valuemax={total}
            aria-valuenow={answers.length} className={"flex "+(total>12?"gap-0 overflow-hidden rounded-full":"gap-1.5")}>
            {quiz.questions.map((q,i)=><span key={q.id} className={"h-1.5 flex-1 "+(total>12?"":"rounded-full ")+(i<answers.length?"bg-tab":i===current?"bg-tab/40":"bg-line")}/>)}
          </div>
        </div>
        <h2 ref={heading} tabIndex={-1} className={"serif text-[22px] font-bold leading-9 outline-none"+(scaled?" min-h-[72px]":"")}>{question.prompt}</h2>
        <div role="group" aria-label={question.prompt} className={"grid "+(scaled?"gap-2.5":"gap-3")}>
          {question.options.map((opt,i)=><button key={question.id+i} aria-pressed={picked===i} onClick={e=>choose(i, e.timeStamp)}
            className={(scaled?"min-h-13":"min-h-16")+" glass flex items-center gap-3 rounded-[20px] px-4 py-3 text-left leading-6 aria-pressed:bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:ring-2 aria-pressed:ring-tab"}>
            <span className={"grid size-7 shrink-0 place-items-center rounded-full text-sm "+(picked===i?"bg-tab text-bg":"bg-[var(--chip-on)] text-tab")}>
              {picked===i?<Icon name="check" size={17}/>:scaled?i+1:String.fromCharCode(65+i)}
            </span>{opt.label}
          </button>)}
        </div>
        {(answers.length>0 || flags.some(Boolean)) && <button className="min-h-11 text-sm text-muted" onClick={()=>router.replace(intro)}>{c.pause}</button>}
      </>}
      {/* 题多时核对页很长，提交按钮和报错固定在屏幕底部 */}
      <div className={"mt-auto flex flex-wrap gap-2"+(reviewing?" sticky bottom-0 z-10 -mx-5 bg-gradient-to-t from-bg via-bg/90 to-transparent px-5 pt-6 pb-[max(16px,env(safe-area-inset-bottom))]":"")}>
        {failure && <p role="alert" className="w-full rounded-xl bg-bg text-sm text-danger">{failure==="save"?c.failed:t.common.error}</p>}
        <button className="btn-ghost glass flex-1 px-2 text-sm" disabled={busy || current===0}
          onClick={()=>update({index:current-1})}>{t.quiz.prev}</button>
        {reviewing ? <button disabled={busy} className="btn-primary flex-[2] px-3 py-2 text-base tracking-normal" onClick={finish}>
          {busy?t.common.loading:failure==="send"?t.common.retry:c.submit}
        </button> : <button className="btn-primary flex-[2] px-3 py-2 text-base tracking-normal" disabled={picked===undefined}
          onClick={()=>update({index:doingReview?total:current+1})}>{complete||current===total-1?c.review:t.quiz.next}</button>}
      </div>
    </div>
    <dialog ref={exit} className="fixed inset-0 m-auto w-[min(90vw,380px)] rounded-[28px] bg-bg p-6 text-ink backdrop:bg-black/50">
      <div className="grid gap-3 text-center">
        <h2 className="text-lg font-semibold">{fmt(c.done,{n:answers.length,total})}</h2>
        <p className="text-sm leading-6 text-muted">{c.draft}</p>
        <button className="btn-primary px-2 text-base tracking-normal" onClick={()=>{exit.current?.close();router.replace(intro)}}>{c.pause}</button>
        <button className="btn-ghost glass" onClick={()=>exit.current?.close()}>{c.resume}</button>
        <button className="min-h-11 text-danger" onClick={discard}>{c.discard}</button>
      </div>
    </dialog>
  </main>;
}
