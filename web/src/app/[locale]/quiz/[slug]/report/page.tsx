"use client";

import { Arrow } from "@/components/icons";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ClaimPlan, StepText } from "@/components/plan/parts";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { price, Unlock, usePay } from "@/components/unlock/Unlock";
import { planCopy } from "@/i18n/plan";
import { quizFlow } from "@/i18n/quizFlow";
import { fmt, useI18n } from "@/i18n/provider";
import { unlock } from "@/i18n/unlock";
import { useDayApi } from "@/lib/dayApi";
import { formatDate, parse, scratch, useBrowserValue } from "@/lib/hooks";
import { features } from "@/lib/stage";
import { useQuery } from "@/lib/talk";
import type { QuizResult } from "@/lib/types";
import { offerPath, type Offer, type QuizReport, type ReportPart } from "@/lib/unlock";

export default function ReportPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, href, locale } = useI18n();
  const u = unlock[locale];
  const query = useQuery();
  const sample = query?.get("sample") === "1";
  const attempt = query?.get("attempt") ?? "";
  const ready = features.membership && query !== undefined;
  const report = useDayApi<QuizReport>(!ready ? null
    : sample ? `/quizzes/${slug}/report-sample`
      : `/quizzes/${slug}/report${/^\d+$/.test(attempt) ? `?attempt=${attempt}` : ""}`, locale);
  const offer = useDayApi<Offer>(ready ? offerPath("REPORT", slug) : null, locale);
  const code = report.error?.code;
  const locked = code === "UNLOCK_REQUIRED" || code === "LOGIN_REQUIRED";
  const again = code === "QUIZ_VERSION_CHANGED" ? u.report.changed : code === "ATTEMPT_NOT_FOUND" ? u.report.first : null;
  // 从结果页点过来的就回到结果页
  const from = parse<QuizResult>(useBrowserValue(() => scratch.raw(`quizResult.${slug}`)));
  const back = from && (!attempt || String(from.attemptId) === attempt) ? "/result" : sample || !report.data ? "" : "/history";
  const unlocked = (o: Offer) => {
    offer.setData(o);
    report.reload();
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={u.name.REPORT} backHref={href(`/quiz/${slug}${back}`)} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {report.data ? <Body report={report.data} offer={offer.data} />
          : report.loading || (locked && offer.loading) ? <p className="mt-16 text-center text-muted">{t.common.loading}</p>
          : again ? <>
              <Notice>{again}</Notice>
              <Link href={href(`/quiz/${slug}/take`)} className="btn-primary">{t.quiz.redo}</Link>
            </>
          : locked && offer.data?.state === "LOCKED"
            ? <Unlock offer={offer.data} update={unlocked} reload={offer.reload} back={`/quiz/${slug}/report${attempt ? `?attempt=${attempt}` : ""}`}
                extra={<Link href={href(`/quiz/${slug}/report?sample=1`)} className="flex min-h-11 items-center text-[14px] text-tab">{u.sample}<Arrow /></Link>} />
          : <button type="button" className="btn-ghost glass mt-16" onClick={() => {
              report.reload();
              offer.reload();
            }}>{t.common.error} {t.common.retry}</button>}
        {sample && report.data && offer.data && offer.data.state !== "CLOSED" && (
          offer.data.state === "LOCKED"
            ? <Unlock offer={offer.data} update={offer.setData} reload={offer.reload} back={`/quiz/${slug}/report`} />
            : <Link href={href(offer.data.state === "OPEN" ? `/quiz/${slug}/report` : `/quiz/${slug}`)} className="btn-primary">
                {offer.data.state === "OPEN" ? u.report.open : u.report.first}
              </Link>
        )}
      </div>
    </main>
  );
}

function Body({ report: r, offer }: { report: QuizReport; offer: Offer | null }) {
  const { t, href, locale } = useI18n();
  const u = unlock[locale];
  const c = u.report;
  const names = (r.top.length ? r.parts.filter((p) => r.top.includes(p.key)) : r.parts.slice(0, 1)).map((p) => p.label);
  // 几项突出时先说排在最前面的一项
  const lead = r.shape === "SEVERAL" ? r.parts[0].label : new Intl.ListFormat(locale).format(names.length ? names : [r.parts[0].label]);
  return <>
    <header>
      <h2 className="serif text-[26px] font-bold">{r.title}</h2>
      <p className="text-[13px] text-muted">
        {r.sample ? <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">{c.sampleTag}</span> : <>{r.createdAt && formatDate(r.createdAt, locale)} · {r.version}</>}
      </p>
    </header>
    {r.sample && <Notice>{c.sampleNote}</Notice>}
    {r.until && <Keep until={r.until} offer={offer} slug={r.slug} />}
    <p className="glass-strong serif rounded-[24px] px-5 py-4 text-[17px] leading-8">{fmt(c.shape[r.shape], { names: lead })}</p>
    {r.parts.map((p) => <Part key={p.key} part={p} total={r.total} scaled={r.kind === "SCALE"} />)}
    <section aria-labelledby="plan" className="glass rounded-[24px] px-5 py-4">
      <h3 id="plan" className="text-[17px] font-semibold">{c.plan}</h3>
      <p className="mt-1 text-[13px] leading-6 text-muted">{c.planLead}</p>
      <ol className="mt-3 flex flex-col divide-y divide-line">
        {r.plan.map((d) => <li key={d.day} className="py-3">
          <p className="text-[13px] font-semibold text-tab">{fmt(c.day, { n: d.day })} · {planCopy[locale].kinds[d.kind].title}</p>
          <div className="mt-1"><StepText step={d} /></div>
        </li>)}
      </ol>
      {!r.sample && r.attemptId !== null && <ClaimPlan slug={r.slug} attempt={r.attemptId} />}
    </section>
    <p className="text-[13px] leading-6 text-soft">{c.note}</p>
    {r.source && <p className="text-[13px] leading-6 text-soft"><strong className="font-semibold">{quizFlow[locale].source}</strong> · {r.source}</p>}
    {!r.sample && <Link href={href("/help")} className="min-h-11 content-center self-center text-[14px] text-danger">{t.common.help}</Link>}
  </>;
}

/** 看广告解锁的只能看一天，这里可以改成长期保留 */
function Keep({ until, offer, slug }: { until: string; offer: Offer | null; slug: string }) {
  const { locale } = useI18n();
  const c = unlock[locale].report;
  const buy = usePay();
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  const time = new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(until));
  return <section className="glass flex flex-wrap items-center justify-between gap-x-3 rounded-[18px] px-4 py-2 text-[13px]">
    <span className="min-h-8 content-center text-muted">{fmt(c.until, { time })}</span>
    {offer?.state === "OPEN" && offer.pay && <button type="button" name="keep" disabled={busy} className="min-h-11 font-semibold text-tab" onClick={async () => {
      wait(true);
      fail(null);
      const problem = await buy("REPORT", slug);
      if (problem) fail(problem.error);
      wait(false);
    }}>{fmt(c.keep, { price: price(offer.pay.amount, locale) })}<Arrow /></button>}
    {error && <p role="alert" className="w-full text-danger">{error}</p>}
  </section>;
}

function Part({ part: p, total, scaled }: { part: ReportPart; total: number; scaled: boolean }) {
  const { locale } = useI18n();
  const c = unlock[locale].report;
  const block = (title: string, body: ReactNode) => <div>
    <h4 className="text-[13px] font-semibold text-muted">{title}</h4>
    <p className="mt-1 text-[15px] leading-7">{body}</p>
  </div>;
  const list = (title: string, moments: ReportPart["up"]) => moments.length > 0 && <details className="text-[14px]">
    <summary className="min-h-11 cursor-pointer content-center text-tab">{title} · {moments.length}</summary>
    <ul className="flex flex-col gap-2 pb-2 text-[13px] leading-6 text-muted">
      {moments.map((m) => <li key={m.prompt}>{m.prompt} → <span className="text-ink">{m.choice}</span></li>)}
    </ul>
  </details>;
  // 这次落在哪一端，就先写哪一端；另一端也写，因为换个场合可能就在那边
  const ends = [block(c.high, p.high), block(c.low, p.low)];
  return <section aria-label={p.label} className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
    <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 text-[18px] font-semibold">{p.label}
      <span className="text-[13px] font-medium text-tab">{scaled ? `${p.score?.toFixed(1)} / 5 · ${p.position}` : fmt(c.count, { total, n: p.count })}</span></h3>
    {!scaled && p.count === 0 && <p className="text-[13px] leading-6 text-muted">{c.zero}</p>}
    {scaled ? <>{p.level === "LOW" ? <>{ends[1]}{ends[0]}</> : <>{ends[0]}{ends[1]}</>}</> : <>{block(c.gain, p.gain)}{block(c.cost, p.cost)}</>}
    <div className="rounded-[18px] bg-[var(--chip-on)] px-4 py-3">{block(c.step, p.step)}</div>
    {p.mixed && <p className="text-[13px] leading-6 text-muted">{c.mixed}</p>}
    {scaled ? <div className="divide-y divide-line">{list(c.up, p.up)}{list(c.down, p.down)}</div> : list(c.scenes, p.up)}
  </section>;
}
