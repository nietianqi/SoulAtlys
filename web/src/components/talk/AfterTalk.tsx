"use client";

import Link from "next/link";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { AskBack, FollowUp } from "@/components/matter/parts";
import { PersonNext } from "@/components/talk/People";
import { Notice } from "@/components/ui";
import { aftertalk } from "@/i18n/aftertalk";
import { care } from "@/i18n/care";
import { fmt, useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { api } from "@/lib/api";
import { useApi, usePrivateVisit } from "@/lib/hooks";
import { dayLabel } from "@/lib/matter";
import { tokyoDate } from "@/lib/records";
import { errorText, type Booking, type Person } from "@/lib/talk";
import type { JournalSaved } from "@/lib/types";
import { uuid } from "@/lib/uuid";

/**
 * 谈完以后：约好回来看的日子到了先问后续，然后是合不合适、带走一句话、再约同一位、过几天回来看看。
 * 每一项都可以跳过，也可以直接“到这里就好”。会谈室结束时和预约详情里用的是同一块。
 */
export function AfterTalk({ booking: b, update }: { booking: Booking; update: (b: Booking) => void }) {
  const { t, href, locale } = useI18n();
  const c = aftertalk[locale];
  const s = scenes[locale];
  const people = useApi<Person[]>("/talk/people", locale, b.fit ?? "");
  const person = people.data?.find((p) => p.card.id === b.provider.id) ?? null;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [telling, setTelling] = useState(false);
  const [enough, setEnough] = useState(false);
  const f = b.followUp;
  const due = Boolean(f?.askOn && f.askOn <= tokyoDate());

  const run = async (work: () => Promise<Booking>) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      update(await work());
      setAsking(false);
      setTelling(false);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const ask = (askIn: number | null, mail: boolean) =>
    run(() => api<Booking>(`/talk/bookings/${b.code}/followup`, { method: "PUT", locale, body: { askIn, mail } }));

  return (
    <div className="flex flex-col gap-4">
      {due || telling ? (
        <>
          <FollowUp mail={f?.askMail ?? false} withNote={false} busy={busy} onSubmit={({ outcome, askIn, mail }) =>
            run(() => api<Booking>(`/talk/bookings/${b.code}/outcome`, { method: "POST", locale, body: { outcome, askIn, mail } }))} />
          <p className="-mt-2 flex items-center justify-between gap-3 px-2 text-[12px] leading-5 text-soft">
            {c.onlyYou}
            {due && <button type="button" disabled={busy} onClick={() => ask(null, false)} className="min-h-11 shrink-0 text-[13px] text-muted">{s.cancel}</button>}
          </p>
        </>
      ) : f?.outcome && (
        <section role="status" className="glass-strong flex flex-col gap-2 rounded-[24px] px-5 py-4">
          <h2 className="text-[16px] font-semibold">{s.outcomes[f.outcome]}</h2>
          <p className="text-[14px] leading-7 text-muted">{c.replies[f.outcome]}</p>
          {f.outcome === "HARDER" && (
            <Link href={href("/help")} className="btn-ghost glass !text-[15px] text-danger"><Icon name="lifebuoy" size={17} />{t.common.help}</Link>
          )}
        </section>
      )}

      <section aria-labelledby="after-fit" className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
        <h2 id="after-fit" className="serif text-[18px] font-semibold">{care[locale].fit}</h2>
        <div className="grid grid-cols-3 gap-2">
          {(["GOOD", "NEUTRAL", "MISMATCH"] as const).map((fit) => (
            <button key={fit} type="button" disabled={busy} aria-pressed={b.fit === fit}
              onClick={() => run(() => api<Booking>(`/talk/bookings/${b.code}/fit`, { method: "PUT", locale, body: { fit } }))}
              className={`glass min-h-12 rounded-2xl px-1 text-[14px] ${b.fit === fit ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>
              {care[locale][fit]}
            </button>
          ))}
        </div>
        <p role={b.fit ? "status" : undefined} className="text-[12px] leading-5 text-soft">{b.fit ? care[locale].sent : care[locale].internal}</p>
      </section>

      <TakeAway />

      {enough ? (
        <section role="status" className="glass flex flex-col items-center gap-2 rounded-[24px] px-5 py-4 text-center">
          <p className="text-[15px] leading-7">{c.enoughDone}</p>
          <Link href={href("/")} className="min-h-11 content-center text-[14px] font-semibold text-tab">{c.home}</Link>
        </section>
      ) : (
        <>
          {b.fit === "MISMATCH" ? (
            <Link className="btn-ghost glass" href={href(`/talk?kind=${b.kind}&lang=${b.lang}&mode=${b.mode}&direction=${b.direction ?? ""}&exclude=${b.provider.id}`)}>
              {care[locale].other}
            </Link>
          ) : person && (
            <section aria-labelledby="after-again" className="glass flex flex-col gap-2 rounded-[24px] px-5 py-4">
              <h2 id="after-again" className="serif text-[18px] font-semibold">{fmt(c.again, { name: b.provider.name })}</h2>
              <PersonNext person={person} onChanged={people.reload} />
            </section>
          )}

          {!due && !telling && (f?.askOn && !asking ? (
            <section className="glass flex flex-col gap-1 rounded-[24px] px-5 py-3">
              <p className="flex items-center gap-2 text-[14px] leading-6">
                <Icon name="calendar" size={17} className="shrink-0 text-accent" />
                {fmt(f.askMail ? s.bookedMail : s.booked, { date: dayLabel(f.askOn, locale) })}
              </p>
              <div className="flex flex-wrap gap-x-5">
                <button type="button" onClick={() => setTelling(true)} className="min-h-11 text-[14px] font-semibold text-tab">{s.followNow}</button>
                <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-[14px] text-tab">{s.change}</button>
                <button type="button" disabled={busy} onClick={() => ask(null, false)} className="min-h-11 text-[14px] text-muted">{s.cancel}</button>
              </div>
            </section>
          ) : f?.outcome !== "OVER" && (
            <AskBack busy={busy} initial={f?.askMail} skip={null} onPick={ask} />
          ))}

          {!due && !telling && (
            <button type="button" onClick={() => setEnough(true)} className="min-h-11 text-[14px] text-muted">{c.enough}</button>
          )}
        </>
      )}
      {err && <Notice tone="danger">{err}</Notice>}
    </div>
  );
}

/** 想带走的一句话，存成一条心事。离开页面再回来时清空没保存的内容 */
function TakeAway() {
  const visit = usePrivateVisit();
  return <TakeForm key={visit} />;
}

function TakeForm() {
  const { t, href, locale } = useI18n();
  const c = aftertalk[locale];
  const [text, setText] = useState("");
  const [clientKey] = useState(uuid);
  const [status, setStatus] = useState<"ready" | "busy" | "failed">("ready");
  const [saved, setSaved] = useState<JournalSaved | null>(null);

  const save = async () => {
    if (!text.trim() || status === "busy") return;
    setStatus("busy");
    try {
      // 只存这句话和“倾诉咨询”这个来源，不带服务者、时间或预约号
      setSaved(await api<JournalSaved>("/entries", { method: "POST", body: { clientKey, feeling: text.trim(), sourceKind: "TALK" } }));
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <section aria-labelledby="after-take" className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h2 id="after-take" className="serif text-[18px] font-semibold">{c.take}</h2>
      {saved ? (
        <>
          <p className="whitespace-pre-wrap text-[15px] leading-7 [overflow-wrap:anywhere]">{text.trim()}</p>
          <p role="status" className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
            {c.taken}
            <Link href={href(`/journal/${saved.entry.id}`)} className="min-h-11 content-center font-semibold text-tab">{c.see}</Link>
          </p>
          {saved.crisis && <HelpResources />}
        </>
      ) : (
        <>
          <p className="text-[13px] leading-6 text-muted">{c.takeHint}</p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} autoComplete="off" aria-labelledby="after-take"
            placeholder={c.takePh} disabled={status === "busy"} className="field resize-none rounded-[20px] text-[16px] leading-7" />
          {status === "failed" && <p role="alert" className="text-[13px] text-danger">{t.common.error}</p>}
          {text.trim() && <button type="button" disabled={status === "busy"} onClick={save} className="btn-ghost glass-strong !min-h-11 self-start !px-5 !text-[14px]">{c.takeSave}</button>}
        </>
      )}
    </section>
  );
}
