"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Arrow, Icon } from "@/components/icons";
import { StepText } from "@/components/plan/parts";
import { TopBar } from "@/components/shell/TopBar";
import { planCopy } from "@/i18n/plan";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import { scratch } from "@/lib/hooks";
import { dayLabel } from "@/lib/matter";
import { FEELINGS, planSummary, REMIND_HOURS, RETEST_DAYS, type Feeling, type Plan, type PlanDay } from "@/lib/plan";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

const chip = (on: boolean) => `glass min-h-11 rounded-full px-4 text-[14px] ${on ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`;

export default function PlanPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  return <Loaded key={id + ":" + user?.id} id={id} />;
}

function Loaded({ id }: { id: string }) {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = planCopy[locale];
  const plan = useDayApi<Plan>(user ? `/plans/${encodeURIComponent(id)}` : null, locale);
  const [crisis, help] = useState(false);
  const p = plan.data;
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={href("/plan")} />
      <div className="flex flex-col gap-4 px-4">
        {crisis && <section className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
          <p role="alert" className="text-[15px] leading-7">{c.crisis}</p>
          <HelpResources />
        </section>}
        {ready && !user && <>
          <p className="mt-10 text-center text-muted">{c.guest}</p>
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/plan/${id}`)} className="btn-primary">{t.login.submit}</Link>
        </>}
        {!p && plan.loading && <p className="mt-16 text-center text-muted">{t.common.loading}</p>}
        {plan.error && user && <button type="button" onClick={plan.reload} className="btn-ghost glass mt-10">{errorText(t, plan.error)} {t.common.retry}</button>}
        {p && <Body key={p.id} plan={p} update={plan.setData} onCrisis={() => {
          help(true);
          window.scrollTo(0, 0);
        }} />}
      </div>
    </main>
  );
}

function Body({ plan: p, update, onCrisis }: { plan: Plan; update: (p: Plan) => void; onCrisis: () => void }) {
  const { t, href, locale } = useI18n();
  const c = planCopy[locale];
  const router = useRouter();
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  const [edit, open] = useState<number | null>(null);
  const today = p.days.find((d) => d.day === p.next);

  async function run(job: () => Promise<Plan>) {
    if (busy) return;
    wait(true);
    fail(null);
    try {
      update(await job());
      open(null);
    } catch (e) {
      fail(errorText(t, e));
    } finally {
      wait(false);
    }
  }
  const mark = (day: number, body: { state: "DONE" | "SKIPPED"; feeling: Feeling | null; note: string }) => run(async () => {
    const result = await api<{ plan: Plan; crisis: boolean }>(`/plans/${p.id}/days/${day}`, { method: "PUT", body, locale });
    if (result.crisis) onCrisis();
    return result.plan;
  });
  const put = (path: string, body: unknown) => run(() => api<Plan>(`/plans/${p.id}/${path}`, { method: "PUT", body, locale }));

  return <>
    <header className="flex flex-col gap-3 px-1">
      <h2 className="serif text-[22px] font-bold leading-snug">{p.title}</h2>
      <ol className="flex gap-1.5" aria-label={c.title}>
        {p.days.map((d) => (
          <li key={d.day} className={`flex h-9 flex-1 items-center justify-center rounded-full text-[13px] ${d.state === "DONE" ? "bg-[var(--tab-active)] text-white" : d.state ? "border border-dashed border-line text-soft" : d.day === p.next ? "ring-2 ring-[var(--tab-active)]" : "glass text-muted"}`}>
            {d.state === "DONE" ? <Icon name="check" size={15} /> : d.day}
            {d.state && <span className="sr-only">{fmt(c.day, { n: d.day })} {c.state[d.state]}</span>}
          </li>
        ))}
      </ol>
    </header>
    {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}

    {p.status === "DONE" ? <Finished plan={p} busy={busy} onRetest={(days, mail) => put("retest", { days, mail })} />
      : today && (p.ready ? (
        <section aria-labelledby="today" className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4 ring-1 ring-[var(--tab-active)]">
          <h3 id="today" className="text-[17px] font-semibold"><span className="block text-[13px] text-tab">{fmt(c.day, { n: today.day })}</span>{c.kinds[today.kind].title}</h3>
          <StepText step={today} />
          <Form key={today.day} day={today} busy={busy} onSave={(body) => mark(today.day, body)} />
          <p className="text-center text-[12px] leading-5 text-soft">{c.pace}</p>
        </section>
      ) : (
        <section className="glass-strong flex flex-col gap-2 rounded-[24px] px-5 py-4">
          <p role="status" className="text-[15px] leading-7">{fmt(c.rest, { date: dayLabel(p.opensOn, locale) })}</p>
          <p className="text-[13px] leading-6 text-muted">{c.next}: {fmt(c.day, { n: today.day })} · {c.kinds[today.kind].title}</p>
        </section>
      ))}

    {p.days.some((d) => d.state) && <ul className="flex flex-col gap-2.5">
      {p.days.filter((d) => d.state).reverse().map((d) => (
        <li key={d.day}>
          <details className="glass group rounded-[22px]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[13px] text-muted">{fmt(c.day, { n: d.day })} · {c.state[d.state!]}{d.feeling && ` · ${c.feelings[d.feeling]}`}</span>
                <span className="text-[15px] font-semibold leading-6">{c.kinds[d.kind].title}</span>
              </span>
              <Icon name="chevronRight" size={18} className="shrink-0 text-soft transition-transform group-open:rotate-90" />
            </summary>
            <div className="flex flex-col gap-3 px-4 pb-4">
              <StepText step={d} />
              {edit === d.day ? <Form day={d} busy={busy} onSave={(body) => mark(d.day, body)} /> : <>
                {d.note && <p className="whitespace-pre-wrap border-l-2 border-[var(--tab-active)] pl-3 text-[14px] leading-7 [overflow-wrap:anywhere]">{d.note}</p>}
                <button type="button" onClick={() => open(d.day)} className="btn-ghost glass !text-[14px]"><Icon name="pen" size={16} />{c.edit}</button>
              </>}
            </div>
          </details>
        </li>
      ))}
    </ul>}

    {p.status === "ACTIVE" && <>
      {p.days.some((d) => d.day > p.next!) && <section aria-labelledby="later" className="glass rounded-[22px] px-4 py-3">
        <h3 id="later" className="text-[14px] font-semibold">{c.later}</h3>
        <ol className="mt-1 text-[14px] leading-7 text-muted">
          {p.days.filter((d) => d.day > p.next!).map((d) => <li key={d.day}>{fmt(c.day, { n: d.day })} · {c.kinds[d.kind].title}</li>)}
        </ol>
      </section>}
      <section aria-labelledby="remind" className="glass flex flex-col gap-3 rounded-[22px] px-4 py-4">
        <h3 id="remind" className="text-[15px] font-semibold">{c.remind}</h3>
        <div role="radiogroup" aria-labelledby="remind" className="flex flex-wrap gap-2">
          {[null, ...REMIND_HOURS].map((h) => (
            <button key={String(h)} type="button" role="radio" aria-checked={p.remindHour === h} disabled={busy} onClick={() => put("reminder", { hour: h, mail: p.remindMail })} className={chip(p.remindHour === h)}>
              {h === null ? c.off : fmt(c.hour, { n: h })}
            </button>
          ))}
        </div>
        {p.remindHour !== null && <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={p.remindMail} disabled={busy} onChange={(e) => put("reminder", { hour: p.remindHour, mail: e.target.checked })} className="size-5 accent-[var(--tab-active)]" />
          <span className="text-[14px]">{c.mail}</span>
        </label>}
        <p className="text-[12px] leading-5 text-soft">{c.remindHint}</p>
      </section>
    </>}
    <button type="button" disabled={busy} className="min-h-11 text-[14px] text-danger" onClick={async () => {
      if (!window.confirm(c.removeConfirm)) return;
      wait(true);
      try {
        await api(`/plans/${p.id}`, { method: "DELETE" });
        router.replace(href("/plan"));
      } catch (e) {
        fail(errorText(t, e));
        wait(false);
      }
    }}>{c.remove}</button>
    <p className="text-center text-xs leading-5 text-soft">{c.privacy}</p>
  </>;
}

function Form({ day, busy, onSave }: { day: PlanDay; busy: boolean; onSave: (body: { state: "DONE" | "SKIPPED"; feeling: Feeling | null; note: string }) => void }) {
  const { locale } = useI18n();
  const c = planCopy[locale];
  const [feeling, choose] = useState<Feeling | null>(day.feeling);
  const [note, write] = useState(day.note ?? "");
  const id = `feel-${day.day}`;
  return (
    <div className="flex flex-col gap-3">
      <p id={id} className="text-[14px] font-semibold">{c.feel}</p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {FEELINGS.map((f) => (
          <button key={f} type="button" aria-pressed={feeling === f} onClick={() => choose(feeling === f ? null : f)} className={chip(feeling === f)}>{c.feelings[f]}</button>
        ))}
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-semibold">{c.note}</span>
        <textarea value={note} onChange={(e) => write(e.target.value)} maxLength={300} rows={3} className="field resize-none rounded-[20px] text-[16px] leading-7" />
        <span className="text-[12px] text-soft">{c.noteHint}</span>
      </label>
      <button type="button" disabled={busy} onClick={() => onSave({ state: "DONE", feeling, note })} className="btn-primary">{day.state === "DONE" ? c.save : c.done}</button>
      {!day.state && <button type="button" disabled={busy} onClick={() => onSave({ state: "SKIPPED", feeling: null, note })} className="min-h-11 text-[14px] text-muted">{c.skip}</button>}
    </div>
  );
}

/** 七天以后：做了什么、哪些轻松，要不要约个日子再测一次 */
function Finished({ plan: p, busy, onRetest }: { plan: Plan; busy: boolean; onRetest: (days: number | null, mail: boolean) => void }) {
  const { href, locale } = useI18n();
  const c = planCopy[locale];
  const s = planSummary(p.days);
  const [mail, setMail] = useState(p.remindMail);
  const list = (title: string, days: PlanDay[]) => days.length > 0 && (
    <div>
      <h4 className="text-[13px] font-semibold text-muted">{title}</h4>
      <ul className="mt-1 flex flex-col gap-1.5 text-[15px] leading-7">{days.map((d) => <li key={d.day}>{d.text}</li>)}</ul>
    </div>
  );
  return <>
    <section aria-labelledby="end" className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h3 id="end" className="serif text-[20px] font-bold">{c.end}</h3>
      <p className="text-[15px] leading-7">{fmt(c.count, { done: s.done, skipped: s.skipped })}</p>
      {list(c.easier, s.easier)}
      {list(c.harder, s.harder)}
      {s.easier.length + s.harder.length === 0 ? <p className="text-[15px] leading-7 text-muted">{c.none}</p> : <p className="text-[14px] leading-7 text-muted">{c.keep}</p>}
      <Link href={href("/journal/new")} className="btn-ghost glass" onClick={() => scratch.set("journalSource", {
        kind: "QUIZ", label: p.title, prompt: (s.easier.length ? s.easier : p.days).filter((d) => d.text).map((d) => d.text).join("\n"),
      })}><Icon name="pen" size={16} />{c.write}</Link>
    </section>
    {p.open && <section aria-labelledby="retest" className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h3 id="retest" className="text-[16px] font-semibold">{c.retest}</h3>
      <p className="text-[13px] leading-6 text-muted">{c.retestHint}</p>
      {p.retestOn ? <>
        <p role="status" className="text-[15px] leading-7">{fmt(c.retestOn, { date: dayLabel(p.retestOn, locale) })}</p>
        <button type="button" disabled={busy} onClick={() => onRetest(null, false)} className="min-h-11 text-[14px] text-muted">{c.cancel}</button>
      </> : <>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} className="size-5 accent-[var(--tab-active)]" />
          <span className="text-[14px]">{c.mail}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {RETEST_DAYS.map((n) => <button key={n} type="button" disabled={busy} onClick={() => onRetest(n, mail)} className={chip(false) + " grow"}>{fmt(c.retestIn, { n })}</button>)}
        </div>
      </>}
      <Link href={href(`/quiz/${p.slug}`)} className="min-h-11 content-center text-center text-[14px] text-tab">{c.again}<Arrow /></Link>
    </section>}
  </>;
}
