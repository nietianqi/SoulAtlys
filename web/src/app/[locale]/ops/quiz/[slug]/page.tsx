"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { locales } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { reviewCopy } from "@/i18n/review";
import { useApi } from "@/lib/hooks";
import type { ReviewSheet } from "@/lib/review";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

/** 给复核人看的全文：题目、计分、结果文字和深度报告，最后留签字的地方。可以打印或存成 PDF */
export default function QuizSheetPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const { ready, user } = useSession();
  const c = reviewCopy[locale];
  const sheet = useApi<ReviewSheet>(ready && user ? `/ops/quizzes/${encodeURIComponent(slug)}` : null, locale, String(user?.id));
  const s = sheet.data;
  return (
    <main className="min-h-dvh pb-10">
      <div className="print:hidden"><TopBar title={c.sheet} backHref={href("/ops")} /></div>
      <div className="flex flex-col gap-6 px-5 text-[15px] leading-7 [overflow-wrap:anywhere]">
        {ready && !user && <Link href={href("/login")} className="btn-primary mt-8 self-center">{t.login.submit}</Link>}
        {sheet.error && <Notice tone="danger">{sheet.error.status === 403 ? t.ops.forbidden : errorText(t, sheet.error)}</Notice>}
        {s && <>
          <nav aria-label={c.langs} className="flex flex-wrap gap-2 print:hidden">
            {locales.map((l) => <Link key={l} href={`/${l}/ops/quiz/${s.slug}`} aria-current={l === locale ? "page" : undefined}
              className={`glass flex min-h-11 items-center rounded-full px-4 text-[14px] ${l === locale ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>{t.langs[l]}</Link>)}
          </nav>
          <button type="button" onClick={() => window.print()} className="btn-primary print:hidden">{c.print}</button>
          <header>
            <h2 className="serif text-[24px] font-bold leading-snug">{s.quiz?.title ?? c.pairTitle}</h2>
            <p className="text-[13px] text-muted">{s.slug} · {s.version} · {t.langs[locale]}</p>
          </header>
          {s.quiz && <QuizText sheet={s} quiz={s.quiz} />}
          {s.pair && <PairText pair={s.pair} />}
          <section className="flex flex-col gap-5 border-t border-[var(--line)] pt-5">
            {c.sign.map((x) => <p key={x} className="border-b border-[var(--line)] pb-2 text-muted">{x}</p>)}
          </section>
        </>}
      </div>
    </main>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section className="flex flex-col gap-3"><h3 className="serif text-[18px] font-semibold">{title}</h3>{children}</section>;
}

function Text({ title, lines }: { title: string; lines: (string | null | undefined)[] }) {
  return <div className="break-inside-avoid"><h4 className="font-semibold">{title}</h4>{lines.filter(Boolean).map((x, i) => <p key={i}>{x}</p>)}</div>;
}

function QuizText({ sheet, quiz }: { sheet: ReviewSheet; quiz: NonNullable<ReviewSheet["quiz"]> }) {
  const { locale } = useI18n();
  const c = reviewCopy[locale];
  const name = (key: string) => quiz.behaviors.find((b) => b.key === key)?.label ?? key;
  return (
    <>
      <Block title={c.about}><p>{quiz.intro}</p><p>{quiz.adds}</p><p>{quiz.scale ? c.scoringScale : c.scoringChoice}</p></Block>
      {quiz.source && <Block title={c.source}><p>{quiz.source}</p></Block>}
      <Block title={c.dims}>{quiz.behaviors.map((b) => <Text key={b.key} title={b.label} lines={[b.about]} />)}</Block>
      <Block title={c.items}>
        {quiz.scale && <p className="text-muted">{quiz.scale.join(" / ")}</p>}
        <ol className="flex list-decimal flex-col gap-2 pl-6">
          {quiz.questions.map((q) => (
            <li key={q.id} className="break-inside-avoid">{q.prompt}
              {quiz.scale ? <span className="block text-[13px] text-muted">{name(q.behavior ?? "")}{q.reverse && ` · ${c.reverse}`}</span>
                : q.options.map((o) => <span key={o.label} className="block text-[14px]">· {o.label} <span className="text-[13px] text-muted">→ {name(o.behavior)}</span></span>)}
            </li>
          ))}
        </ol>
      </Block>
      <Block title={c.results}>
        {Object.entries(quiz.results).map(([key, r]) => {
          const [dim, level] = key.split(".");
          return <Text key={key} title={[name(dim), level && c.levels[level], r.label !== name(dim) && r.label].filter(Boolean).join(" · ")} lines={[r.observation, r.condition, r.tip]} />;
        })}
        <Text title={c.tie} lines={[quiz.tie.observation, quiz.tie.condition, quiz.tie.tip]} />
        {quiz.balanced && <Text title={c.balanced} lines={[quiz.balanced.observation, quiz.balanced.condition, quiz.balanced.tip]} />}
      </Block>
      {sheet.report && <Block title={c.report}>
        {Object.entries(sheet.report).map(([key, r]) => <Text key={key} title={name(key)}
          lines={(["gain", "cost", "high", "low", "step"] as const).map((k) => r[k] && `${c.reportKeys[k]}: ${r[k]}`)} />)}
      </Block>}
    </>
  );
}

function PairText({ pair }: { pair: NonNullable<ReviewSheet["pair"]> }) {
  const { locale } = useI18n();
  const c = reviewCopy[locale];
  const questions = (list: { prompt: string; options: string[] }[]) => (
    <ol className="flex list-decimal flex-col gap-2 pl-6">
      {list.map((q) => <li key={q.prompt} className="break-inside-avoid">{q.prompt}{q.options.map((o) => <span key={o} className="block text-[14px]">· {o}</span>)}</li>)}
    </ol>
  );
  return (
    <>
      {pair.parts.map((p) => (
        <Block key={p.key} title={p.name}>
          <p className="text-muted">{p.high} / {p.mid} / {p.low}</p>
          {questions(p.questions)}
          {Object.entries(p.texts).map(([k, x]) => <Text key={k} title={`${c.results} · ${k === "HIGH" ? `${c.levels.SAME}: ${p.high}` : k === "LOW" ? `${c.levels.SAME}: ${p.low}` : c.levels[k]}`} lines={[x.text, x.action]} />)}
        </Block>
      ))}
      <Block title={pair.care.name || c.care}>
        {Object.entries(pair.care.kinds).map(([k, x]) => <Text key={k} title={x.label} lines={[x.action]} />)}
        {questions(pair.care.questions)}
        {Object.entries(pair.care.texts).map(([k, x]) => <Text key={k} title={`${c.results} · ${c.levels[k] ?? k}`} lines={[x.text, x.action]} />)}
      </Block>
    </>
  );
}
