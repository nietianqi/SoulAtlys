"use client";
import { Apply } from "@/components/talk/Operations";
import { usePrivateVisit } from "@/lib/hooks";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Glyph, Notice, Segmented } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import {
  errorText,
  formatClock,
  formatSlot,
  tokyoDate,
  useNow,
  yen,
  type Settlements,
  type WorkBooking,
  type WorkMe,
  type WorkSlot,
} from "@/lib/talk";

type Tab = "bookings" | "slots" | "settlements";

/** 服务者工作台（PRD F11）：预约、档期、结算。资质到期或督导逾期时暂停接单 */
export default function WorkPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const visit=usePrivateVisit();
  const scope=[user?.id,visit].join("-");
  const me = useApi<WorkMe>(ready && user ? "/work/me" : null, locale,scope);
  const [tab, setTab] = useState<Tab>("bookings");

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.work.title} backHref={href("/me")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/work")} className="btn-primary mt-8 self-center">
            {t.login.submit}
          </Link>
        )}
        {me.error?.code==="NOT_PROVIDER" ? <Apply key={scope}/> : me.error && <Notice tone="danger">{errorText(t, me.error)}</Notice>}
        {me.data && (
          <>
            <section className="glass flex items-center gap-3 rounded-[22px] p-4">
              <Glyph text={me.data.name.slice(0, 1)} size={48} />
              <div className="flex flex-1 flex-col">
                <span className="text-[17px] font-semibold">{me.data.name}</span>
                <span className="text-[12px] text-muted">
                  {me.data.kind === "COUNSELOR" ? t.talk.counsel : t.talk.listen} · {me.data.languages.map((l) => t.langs[l]).join(" / ")}
                </span>
                {me.data.certifiedReply && <span className="text-[12px] text-accent">{t.work.certified}</span>}
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[12px] ${me.data.sellable ? "bg-[var(--chip-on)] text-tab" : "text-danger ring-1 ring-current"}`}>
                {me.data.sellable ? t.work.sellable : t.work.notSellable}
              </span>
            </section>
            {me.data.issues.map((i) => (
              <Notice key={i} tone="danger">
                {t.work.issues[i]}
              </Notice>
            ))}
            <Segmented
              label={t.work.title}
              value={tab}
              onChange={setTab}
              options={[
                { value: "bookings", label: t.work.bookings },
                { value: "slots", label: t.work.slots },
                { value: "settlements", label: t.work.settlements },
              ]}
            />
            {tab === "bookings" && <Bookings />}
            {tab === "slots" && <Slots />}
            {tab === "settlements" && <Payouts />}
          </>
        )}
      </div>
    </main>
  );
}

function Bookings() {
  const { t, href, locale } = useI18n();
  const { data, reload } = useApi<WorkBooking[]>("/work/bookings", locale);
  useEffect(() => {
    const timer = window.setInterval(reload, 5000);
    window.addEventListener("focus", reload);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  if (data?.length === 0) return <p className="py-6 text-center text-[14px] text-muted">{t.work.empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {data?.map((b) => (
        <li key={b.code} className="glass flex flex-col gap-1.5 rounded-[20px] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex-1 font-semibold">
              {formatSlot(b.startsAt, locale)} – {formatClock(b.endsAt, locale)}
            </span>
            <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[12px] text-muted">{t.bookings.status[b.status]}</span>
          </div>
          <span className="text-[13px] text-muted">
            {t.langs[b.lang]} · {t.modes[b.mode]}
            {b.effectiveMinutes !== null && ` · ${fmt(t.bookings.effective, { n: b.effectiveMinutes })}`}
          </span>
          {b.share && (
            <p className="text-[13px] leading-6">
              <span className="text-soft">{t.work.share}：</span>
              {b.share}
            </p>
          )}
          {b.canEnter && (
            <Link href={href(`/talk/room/${b.code}`)} className="btn-primary mt-1 !min-h-10 !text-[15px]">
              {t.bookings.enter}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function Slots() {
  const { t, locale } = useI18n();
  const slots = useApi<WorkSlot[]>("/work/slots", locale);
  const now = useNow(60_000);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState("20:00");
  const [pending, setPending] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const day = date ?? (now === null ? "" : tokyoDate(now + 86_400_000));

  const add = () => {
    if (!day || !time) return;
    const iso = new Date(`${day}T${time}:00+09:00`).toISOString();
    setPending((p) => (p.includes(iso) ? p : [...p, iso].sort()));
  };

  const publish = async () => {
    setNote(null);
    try {
      const res = await api<{ created: number; skipped: string[] }>("/work/slots", { method: "POST", body: { starts: pending } });
      setNote(fmt(t.work.published, { n: res.created, m: res.skipped.length }));
      setPending([]);
      slots.reload();
    } catch (e) {
      setNote(errorText(t, e));
    }
  };

  const remove = async (id: number) => {
    setNote(null);
    try {
      await api(`/work/slots/${id}`, { method: "DELETE" });
      slots.reload();
    } catch (e) {
      setNote(errorText(t, e));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="glass flex flex-col gap-3 rounded-[22px] p-4">
        <h3 className="font-semibold">{t.work.publish}</h3>
        <div className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
          <label className="flex flex-col gap-1 text-[12px] text-muted">
            {t.work.date}
            <input type="date" value={day} onChange={(e) => setDate(e.target.value)} className="field !min-h-10 !py-1.5" />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted">
            {t.work.time}
            <input type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} className="field !min-h-10 !py-1.5" />
          </label>
          <button type="button" onClick={add} aria-label={t.work.add} className="glass-strong flex size-10 items-center justify-center rounded-full">
            <Icon name="plus" size={18} />
          </button>
        </div>
        {pending.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {pending.map((p) => (
              <button key={p} type="button" onClick={() => setPending((x) => x.filter((y) => y !== p))} className="flex items-center gap-1 rounded-full bg-[var(--chip-on)] px-2.5 py-1 text-[12px]">
                {formatSlot(p, locale)}
                <Icon name="close" size={12} />
              </button>
            ))}
          </div>
        )}
        <button type="button" disabled={pending.length === 0} onClick={publish} className="btn-primary !min-h-11 !text-base">
          {t.work.publish}
        </button>
        {note && <p className="text-[13px] text-accent">{note}</p>}
      </section>

      <ul className="flex flex-col gap-2">
        {slots.data?.length === 0 && <p className="py-4 text-center text-[14px] text-muted">{t.work.empty}</p>}
        {slots.data?.map((s) => (
          <li key={s.id} className="glass flex items-center gap-2 rounded-[16px] px-4 py-2 text-[14px]">
            <span className="flex-1">
              {formatSlot(s.startsAt, locale)} – {formatClock(s.endsAt, locale)}
            </span>
            <span className="text-[12px] text-muted">{t.work.slotStatus[s.status]}</span>
            {s.status === "OPEN" && (
              <button type="button" onClick={() => remove(s.id)} className="min-h-9 px-2 text-[13px] text-danger">
                {t.work.remove}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Payouts() {
  const { t, locale } = useI18n();
  const { data } = useApi<Settlements>("/work/settlements", locale);
  if (!data) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="glass rounded-[18px] px-3 py-3">
          <p className="text-[18px] font-semibold">{fmt(t.work.ready, { n: yen(data.readyTotal, locale) })}</p>
        </div>
        <div className="glass rounded-[18px] px-3 py-3">
          <p className="text-[14px] text-muted">{fmt(t.work.frozen, { n: data.frozenCount })}</p>
        </div>
      </div>
      {data.lines.length === 0 && <p className="py-4 text-center text-[14px] text-muted">{t.work.empty}</p>}
      <ul className="flex flex-col gap-2">
        {data.lines.map((l) => (
          <li key={l.code} className="glass grid grid-cols-[1fr_auto] gap-1 rounded-[16px] px-4 py-2 text-[13px]">
            <span className="font-medium">
              {formatSlot(l.startsAt, locale)} · {l.period}
            </span>
            <span className={l.settlement === "FROZEN" ? "text-danger" : "text-tab"}>{t.work.settlement[l.settlement]}</span>
            <span className="text-muted">
              {t.work.paid} ¥{yen(l.paid, locale)} · {t.work.refunded} ¥{yen(l.refunded, locale)}
            </span>
            <span className="font-semibold">
              {t.work.amount} ¥{yen(l.providerAmount, locale)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
