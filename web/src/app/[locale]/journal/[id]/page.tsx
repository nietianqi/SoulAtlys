"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import {
  EntryFields,
  formatLocal,
  hasContent,
  headline,
  ReminderField,
  reminderBody,
  reminderOff,
  SavedLine,
  textBody,
  textOf,
  type EntryText,
  type Reminder,
} from "@/components/journal/parts";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { ApiError, api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { toLocalInput } from "@/lib/records";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";
import type { JournalDetail, JournalEntry, JournalSaved, ReviewOutcome } from "@/lib/types";
import { uuid } from "@/lib/uuid";

const OUTCOMES: ReviewOutcome[] = ["TRIED", "NOT_YET", "CHANGED"];

/**
 * 记录详情（PRD F03）：按时间展示行动和历史回顾；可编辑、回顾、设提醒、结束或重新打开、删除。
 * 只打开详情不算回顾。两台设备同时修改时提示已有新版本，可以载入最新版本或把自己的内容另存，不静默覆盖。
 */
export default function JournalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const { user, ready } = useSession();
  const detail = useApi<JournalDetail>(user ? `/entries/${id}` : null, locale);
  const [editing, setEditing] = useState<EntryText | null>(null);
  const [conflict, setConflict] = useState(false);
  const [crisis, setCrisis] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (ready && !user) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.journal.title} backHref={href("/journal")} />
        <div className="mt-6 flex flex-col items-center gap-4 px-5 text-center">
          <p className="text-[14px] leading-6 text-muted">{t.journal.loginFirst}</p>
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/journal/${id}`)} className="btn-primary">
            {t.login.submit}
          </Link>
        </div>
      </main>
    );
  }

  const notFound = detail.error instanceof ApiError && detail.error.status === 404;
  const e = detail.data?.entry;

  /** 统一处理保存结果：更新本页数据，危机信号时在页首显示求助资源 */
  const run = async (fn: () => Promise<JournalSaved | JournalEntry>) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fn();
      if ("crisis" in r) setCrisis(r.crisis);
      detail.reload();
      return true;
    } catch (x) {
      if (x instanceof ApiError && x.code === "ENTRY_CONFLICT") setConflict(true);
      else setErr(errorText(t, x));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!e || !editing) return;
    if (await run(() => api<JournalSaved>(`/entries/${e.id}`, { method: "PUT", body: { rev: e.rev, ...textBody(editing) } }))) setEditing(null);
  };

  /** 冲突时把自己正在写的内容另存为一条新记录，原记录保持别处的最新版本 */
  const saveAsNew = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const r = await api<JournalSaved>("/entries", { method: "POST", body: { clientKey: uuid(), ...textBody(editing) } });
      setConflict(false);
      setEditing(null);
      router.push(href(`/journal/${r.entry.id}`));
    } catch (x) {
      setErr(errorText(t, x));
    } finally {
      setBusy(false);
    }
  };

  const loadLatest = () => {
    setConflict(false);
    setEditing(null);
    detail.reload();
  };

  const remove = async () => {
    if (!e || !window.confirm(t.journal.deleteConfirm)) return;
    await api(`/entries/${e.id}`, { method: "DELETE" });
    router.replace(href("/journal"));
  };

  const end = async () => {
    if (!e || !window.confirm(t.journal.endConfirm)) return;
    await run(() => api<JournalEntry>(`/entries/${e.id}/end`, { method: "POST" }));
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.journal.title} backHref={href("/journal")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {detail.loading && !e && <p className="mt-10 text-center text-muted">{t.common.loading}</p>}
        {notFound && <p className="mt-10 text-center text-[14px] text-muted">{t.journal.notFound}</p>}
        {detail.error && !notFound && <p className="mt-10 text-center text-danger">{t.common.error}</p>}

        {crisis && (
          <section className="glass-strong flex flex-col gap-3 rounded-[22px] px-4 py-4">
            <h2 className="serif text-[18px] font-bold">{t.journal.crisis}</h2>
            <p className="text-[14px] leading-6 text-muted">{t.journal.crisisBody}</p>
            <HelpResources />
          </section>
        )}

        {e && editing && (
          <>
            <EntryFields value={editing} onChange={setEditing} />
            {!hasContent(editing) && <p className="text-[12px] text-soft">{t.journal.needOne}</p>}
            {conflict && (
              <div role="alert" className="glass-strong flex flex-col gap-2 rounded-[20px] px-4 py-3">
                <p className="text-[14px] leading-6 text-danger">{t.journal.conflict}</p>
                <button type="button" onClick={saveAsNew} disabled={busy || !hasContent(editing)} className="btn-primary !text-[15px]">
                  {t.journal.saveAsNew}
                </button>
                <button type="button" onClick={loadLatest} className="min-h-11 rounded-full text-[14px] text-muted">
                  {t.journal.loadLatest}
                </button>
              </div>
            )}
            {err && (
              <p role="alert" className="text-sm text-danger">
                {err}
              </p>
            )}
            {!conflict && (
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(null)} className="glass min-h-12 flex-1 rounded-full text-[15px]">
                  {t.common.cancel}
                </button>
                <button type="button" onClick={saveEdit} disabled={busy || !hasContent(editing)} className="btn-primary flex-[2]">
                  {t.journal.save}
                </button>
              </div>
            )}
          </>
        )}

        {e && !editing && (
          <>
            <header className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                {e.topic && <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">{t.directions[e.topic]}</span>}
                {e.sourceKind && <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">{t.journal.sources[e.sourceKind]}</span>}
                {e.status === "ENDED" && <span className="rounded-full border border-current px-2 py-0.5">{t.journal.ended}</span>}
              </div>
              <h1 className="serif text-[24px] font-bold leading-snug">{e.title ?? headline(e, t.journal.untitled)}</h1>
              <span className="flex items-center gap-1.5">
                <Icon name="lock" size={12} className="text-soft" />
                <SavedLine entry={e} />
              </span>
              {e.sourceLabel && (e.sourceKind === "QUIZ" ? (
                <Link href={href("/portrait")} className="flex min-h-11 items-center gap-1 self-start text-[13px] text-tab">
                  {fmt(t.journal.from, { source: e.sourceLabel })}
                  <Icon name="chevronRight" size={14} />
                </Link>
              ) : <span className="text-[12px] text-soft">{fmt(t.journal.from, { source: e.sourceLabel })}</span>)}
            </header>

            {(
              [
                [t.journal.fact, e.fact],
                [t.journal.feeling, e.feeling],
              ] as const
            ).map(([label, v]) =>
              v ? (
                <section key={label} className="glass flex flex-col gap-1 rounded-[20px] px-4 py-3">
                  <h2 className="text-[12px] text-muted">{label}</h2>
                  <p className="whitespace-pre-wrap text-[15px] leading-7">{v}</p>
                </section>
              ) : null,
            )}

            {e.nextStep && (
              <section className={`flex flex-col gap-1 rounded-[20px] px-4 py-3 ${e.pending ? "glass-strong ring-1 ring-[var(--tab-active)]" : "glass"}`}>
                <h2 className="text-[12px] text-muted">{t.journal.nextStep}</h2>
                <p className={`whitespace-pre-wrap text-[15px] leading-7 ${e.stepTried ? "text-muted line-through decoration-1" : "font-semibold"}`}>{e.nextStep}</p>
                {e.reviews > 0 && <span className="text-[12px] text-soft">{fmt(t.journal.counts, { reviews: e.reviews, tried: e.tried })}</span>}
              </section>
            )}

            {err && (
              <p role="alert" className="text-sm text-danger">
                {err}
              </p>
            )}
            {conflict && (
              <div role="alert" className="glass flex items-center gap-2 rounded-[18px] px-4 py-3">
                <p className="flex-1 text-[13px] text-danger">{t.errors.ENTRY_CONFLICT}</p>
                <button type="button" onClick={loadLatest} className="min-h-10 text-[13px] font-semibold text-tab">
                  {t.journal.loadLatest}
                </button>
              </div>
            )}

            {e.pending && <ReviewPanel entry={e} busy={busy} onSubmit={run} />}
            {e.pending && <ReminderPanel entry={e} busy={busy} onSubmit={run} />}

            {e.status === "OPEN" && !e.pending && (
              <div className="glass flex flex-col gap-2 rounded-[20px] px-4 py-3">
                {e.stepTried && <p className="text-[13px] leading-6 text-muted">{t.journal.tried}</p>}
                <button type="button" onClick={() => setEditing({ ...textOf(e), nextStep: "" })} className="btn-primary !text-[15px]">
                  {t.journal.addStep}
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditing(textOf(e))} className="glass flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[14px]">
                <Icon name="pen" size={15} />
                {t.journal.edit}
              </button>
              {e.status === "OPEN" ? (
                <button type="button" onClick={end} disabled={busy} className="glass flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[14px]">
                  <Icon name="check" size={15} />
                  {t.journal.end}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => run(() => api<JournalEntry>(`/entries/${e.id}/reopen`, { method: "POST" }))}
                  disabled={busy}
                  className="glass flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[14px]"
                >
                  <Icon name="refresh" size={15} />
                  {t.journal.reopen}
                </button>
              )}
              <button type="button" onClick={remove} className="glass ml-auto flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[14px] text-danger">
                <Icon name="trash" size={15} />
                {t.common.delete}
              </button>
            </div>

            <section aria-labelledby="history" className="flex flex-col gap-2">
              <h2 id="history" className="serif px-1 text-[18px] font-semibold">
                {t.journal.history}
              </h2>
              {detail.data!.events.length === 0 && <p className="px-1 text-[13px] text-muted">{t.journal.noHistory}</p>}
              <ol className="flex flex-col">
                {detail.data!.events.map((v) => (
                  <li key={v.id} className="relative flex gap-3 pb-4 pl-1 last:pb-0">
                    <span aria-hidden="true" className="mt-1.5 size-2.5 shrink-0 rounded-full bg-[var(--tab-active)]" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-[12px] text-muted">
                        {formatLocal(v.at, locale)} · <span className="font-semibold text-[var(--ink)]">{t.journal.events[v.kind]}</span>
                      </span>
                      {v.step && <span className="text-[14px] leading-6">{v.step}</span>}
                      {v.note && <span className="text-[13px] leading-6 text-muted">{v.note}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

type Submit = (fn: () => Promise<JournalSaved | JournalEntry>) => Promise<boolean>;

/** 回顾结果三选一：试过了、还没试、换个办法（换办法要写新的一步）；还没试和换办法可以另设提醒 */
function ReviewPanel({ entry, busy, onSubmit }: { entry: JournalEntry; busy: boolean; onSubmit: Submit }) {
  const { t } = useI18n();
  const [outcome, setOutcome] = useState<ReviewOutcome | null>(null);
  const [note, setNote] = useState("");
  const [step, setStep] = useState("");
  const [reminder, setReminder] = useState<Reminder>(reminderOff);
  const remind = outcome === "TRIED" ? { remindAt: null, remindMail: false } : reminderBody(reminder);
  const ok = outcome !== null && remind !== null && (outcome !== "CHANGED" || step.trim() !== "");

  const submit = async () => {
    if (!ok || !remind) return;
    const done = await onSubmit(() =>
      api<JournalSaved>(`/entries/${entry.id}/reviews`, {
        method: "POST",
        body: { rev: entry.rev, outcome, note, nextStep: outcome === "CHANGED" ? step : null, ...remind },
      }),
    );
    if (done) {
      setOutcome(null);
      setNote("");
      setStep("");
      setReminder(reminderOff);
    }
  };

  return (
    <section aria-labelledby="review" className="glass-strong flex flex-col gap-3 rounded-[22px] px-4 py-4">
      <h2 id="review" className="serif text-[18px] font-semibold">
        {t.journal.reviewTitle}
      </h2>
      <div className="grid grid-cols-3 gap-1.5">
        {OUTCOMES.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={outcome === o}
            onClick={() => setOutcome(o)}
            className={`glass min-h-12 rounded-2xl px-1 text-[13px] leading-4 ${outcome === o ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}
          >
            {t.journal.outcomes[o]}
          </button>
        ))}
      </div>
      {outcome === "CHANGED" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold">{t.journal.newStep}</span>
          <textarea value={step} onChange={(e) => setStep(e.target.value)} maxLength={500} rows={2} placeholder={t.journal.nextStepPlaceholder} className="field resize-none rounded-[18px] text-[16px] leading-7" />
        </label>
      )}
      {outcome && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t.journal.note}</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="field resize-none rounded-[18px] text-[16px] leading-7" />
        </label>
      )}
      {outcome && outcome !== "TRIED" && <ReminderField value={reminder} onChange={setReminder} label={t.journal.remindAgain} />}
      <button type="button" onClick={submit} disabled={!ok || busy} className="btn-primary">
        {t.journal.submitReview}
      </button>
    </section>
  );
}

/** 当前这一步的提醒：显示时间，可以改时间或关闭；关闭后待回顾仍在 */
function ReminderPanel({ entry, busy, onSubmit }: { entry: JournalEntry; busy: boolean; onSubmit: Submit }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [reminder, setReminder] = useState<Reminder>(reminderOff);
  const body = reminderBody(reminder);

  const start = () => {
    setReminder(entry.remindAt ? { on: true, at: toLocalInput(new Date(entry.remindAt)), mail: entry.remindMail } : reminderOff);
    setOpen(true);
  };
  const save = async () => {
    if (!body) return;
    if (await onSubmit(() => api<JournalEntry>(`/entries/${entry.id}/reminder`, { method: "PUT", body }))) setOpen(false);
  };

  if (!open) {
    return (
      <button type="button" onClick={start} className="glass flex min-h-12 items-center gap-3 rounded-[20px] px-4 text-left">
        <Icon name="bell" size={18} />
        <span className="flex-1 text-[14px]">{entry.remindAt ? fmt(t.journal.remindOn, { time: formatLocal(entry.remindAt, locale) }) : t.journal.remindOff}</span>
        <Icon name="chevronRight" size={16} />
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <ReminderField value={reminder} onChange={setReminder} />
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen(false)} className="glass min-h-11 flex-1 rounded-full text-[14px]">
          {t.common.cancel}
        </button>
        <button type="button" onClick={save} disabled={!body || busy} className="btn-primary flex-[2] !min-h-11 !text-[15px]">
          {t.journal.save}
        </button>
      </div>
    </div>
  );
}
