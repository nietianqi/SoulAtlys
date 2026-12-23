"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QuizReview } from "@/components/QuizReview";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { pairCopy } from "@/i18n/pair";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { restorePair, type Pair, type PairDraft, type PairQuestion, type Relation } from "@/lib/pair";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

type Props = { relation?: Relation; code?: string; back: string; path: string };

/** 作答。发起的人传 relation，被邀请的人传 code。没登录也能先答，提交前再登录，草稿留在这次浏览里 */
export function PairTake(props: Props) {
  const { t, locale } = useI18n();
  const visit = usePrivateVisit();
  const { data, error, reload } = useApi<PairQuestion[]>("/pairs/questions", locale);
  if (error) return <main><TopBar title={pairCopy[locale].title} backHref={props.back} /><button type="button" onClick={reload} className="glass mx-5 mt-16 min-h-12 rounded-2xl px-4">{t.common.error} {t.common.retry}</button></main>;
  if (!data) return <p className="mt-24 text-center text-muted">{t.common.loading}</p>;
  return <Session key={visit} {...props} questions={data} />;
}

function Session({ relation, code, back, path, questions }: Props & { questions: PairQuestion[] }) {
  const { t, href, locale } = useI18n();
  const { ready, user } = useSession();
  const router = useRouter();
  const c = pairCopy[locale];
  const key = "pairDraft." + (code ?? "own");
  const [draft, setDraft] = useState<PairDraft>(() => restorePair(scratch.get<PairDraft>(key), questions));
  const [agree, setAgree] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const tapped = useRef(-Infinity);
  const { answers, index, name } = draft;
  const total = questions.length;
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  function update(changes: Partial<PairDraft>) {
    const next = { ...draft, ...changes };
    scratch.set(key, next);
    setDraft(next);
  }
  function choose(i: number, at: number) {
    // 忽略紧接着的第二次点击，免得双击替下一题作答
    if (at - tapped.current < 300) return;
    tapped.current = at;
    const copy = answers.slice();
    copy[index] = i;
    update({ answers: copy, index: copy.length === total ? total : index + 1 });
  }
  async function submit() {
    if (busy) return;
    wait(true);
    fail(null);
    try {
      const pair = code
        ? await api<Pair>(`/pairs/invite/${encodeURIComponent(code)}`, { method: "POST", body: { name, answers, agree }, locale })
        : await api<Pair>("/pairs", { method: "POST", body: { relation, name, answers }, locale });
      scratch.remove(key);
      router.replace(href(`/pair/${pair.id}`));
    } catch (e) {
      fail(errorText(t, e));
      wait(false);
    }
  }

  if (index < total) {
    const q = questions[index];
    return (
      <main className="flex min-h-dvh flex-col pb-[max(24px,env(safe-area-inset-bottom))]">
        <TopBar title={c.title} backHref={back} />
        <div className="flex flex-1 flex-col gap-5 px-5">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-tab">{fmt(c.progress, { i: index + 1, n: total })}</p>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answers.length} aria-label={fmt(c.progress, { i: index + 1, n: total })} className="h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-tab" style={{ width: `${(answers.length / total) * 100}%` }} />
            </div>
          </div>
          <h2 ref={heading} tabIndex={-1} className="serif min-h-[72px] text-[22px] font-bold leading-9 outline-none">{q.prompt}</h2>
          <div role="group" aria-label={q.prompt} className="grid gap-3">
            {q.options.map((text, i) => (
              <button key={index + ":" + i} type="button" aria-pressed={answers[index] === i} onClick={(e) => choose(i, e.timeStamp)}
                className="glass flex min-h-16 items-center gap-3 rounded-[20px] px-4 py-3 text-left leading-6 aria-pressed:bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:ring-2 aria-pressed:ring-tab">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--chip-on)] text-sm text-tab">{answers[index] === i ? <Icon name="check" size={17} /> : String.fromCharCode(65 + i)}</span>{text}
              </button>
            ))}
          </div>
          {index > 0 && <button type="button" onClick={() => update({ index: index - 1 })} className="btn-ghost glass mt-auto">{c.prev}</button>}
        </div>
      </main>
    );
  }
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={back} />
      <div className="flex flex-col gap-4 px-5">
        <h2 ref={heading} tabIndex={-1} className="serif text-2xl font-semibold outline-none">{c.last}</h2>
        <p className="flex gap-2 text-[14px] leading-7 text-muted"><Icon name="lock" size={16} className="mt-1.5 shrink-0" />{c.lastBody}</p>
        <label className="flex flex-col gap-2">
          <span className="text-[15px] font-semibold">{c.name}</span>
          <input value={name} onChange={(e) => update({ name: e.target.value })} maxLength={20} autoComplete="off" className="field min-h-13 rounded-[18px] text-[16px]" />
          <span className="text-[12px] text-soft">{c.nameHint}</span>
        </label>
        {code && <label className="glass flex items-start gap-3 rounded-[20px] px-4 py-3">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--tab-active)]" />
          <span className="text-[15px] leading-7">{c.agree}<span className="block text-[13px] leading-6 text-muted">{c.agreeHint}</span></span>
        </label>}
        {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
        {ready && !user ? <>
          <p className="text-center text-[13px] text-muted">{c.loginFirst}</p>
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", path)} className="btn-primary">{c.login}</Link>
        </> : <button type="button" disabled={busy || !ready || !name.trim()} onClick={submit} className="btn-primary">{busy ? t.common.loading : c.submit}</button>}
        <p className="text-center text-[12px] text-soft">{c.adult}</p>
        <details className="group glass rounded-[20px] px-4">
          <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between text-[15px] font-semibold [&::-webkit-details-marker]:hidden">{c.answers}<Icon name="chevronRight" size={18} className="transition-transform group-open:rotate-90" /></summary>
          <div className="pb-4"><QuizReview disabled={busy} edit={(i) => update({ index: i })} rows={questions.map((q, i) => ({ prompt: q.prompt, answer: q.options[answers[i]] }))} /></div>
        </details>
      </div>
    </main>
  );
}
