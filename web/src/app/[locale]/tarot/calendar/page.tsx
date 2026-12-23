"use client";

import Link from "next/link";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { TarotCardFace } from "@/components/tarot/TarotCardFace";
import { Icon } from "@/components/icons";
import { KeepSwitch } from "@/components/matter/Keep";
import { MatterRow } from "@/components/matter/parts";
import { scenes } from "@/i18n/scenes";
import { stars } from "@/i18n/stars";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { monthCells, shiftMonth } from "@/lib/records";
import type { MatterBrief } from "@/lib/matter";
import type { GuideCard, TarotMonth } from "@/lib/types";

export default function CalendarPage() {
  const { locale, t, href } = useI18n();
  const { user, ready } = useSession();
  const s = stars[locale];
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={s.calendar} backHref={href("/explore#tarot")} />
      <div className="flex flex-col gap-4 px-4">
        <p className="px-2 text-center text-xs leading-5 text-muted">{scenes[locale].calendarNote}</p>
        {!ready ? <p>{t.common.loading}</p> : user ? <Calendar key={user.id} /> :
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/tarot/calendar")} className="btn-primary">{s.signin}</Link>}
      </div>
    </main>
  );
}

function Calendar() {
  const { locale, t, href } = useI18n();
  const s = stars[locale];
  const [month, setMonth] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const cal = useApi<TarotMonth>("/tarot/calendar" + (month ? "?month=" + month : ""), locale);
  const guide = useApi<GuideCard[]>("/tarot/guide", locale);
  const asked = useApi<MatterBrief[]>("/matters", locale);
  const c = scenes[locale];
  if (cal.loading || guide.loading) return <p role="status">{t.common.loading}</p>;
  if (!cal.data || !guide.data) return <button className="btn-ghost glass" onClick={() => { cal.reload(); guide.reload(); }}>{t.common.retry}</button>;
  const { today, days, month: shown } = cal.data;
  // 点了某一天就只看那一天，没点时显示最近一张
  const focus = date ? days.find(d => d.date === date) : days[0];
  const matters = (asked.data ?? []).filter(m => date ? m.date === date : m.date.startsWith(shown));
  const askedOn = new Set((asked.data ?? []).map(m => m.date));
  const selected = guide.data.find(c => c.card.code === focus?.code);
  const byDate = new Map(days.map(d => [d.date, d.code]));
  const byCode = new Map(guide.data.map(item => [item.card.code, item.card]));
  function move(delta: number) {
    setMonth(shiftMonth(shown, delta));
    setDate("");
    setFailed(false);
  }
  async function remove() {
    if (!focus || !window.confirm(s.confirm)) return;
    setBusy(true);
    setFailed(false);
    try {
      await api("/tarot/calendar/" + focus.date, { method: "DELETE" });
      cal.reload();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return (
    <>
      <section className="glass rounded-[28px] p-3">
        <div className="flex items-center justify-between">
          <button className="grid size-11 place-items-center" aria-label={s.prev} disabled={busy || shown === "2000-01"} onClick={() => move(-1)}><Icon name="chevronLeft" size={20} /></button>
          <h1 className="serif text-xl font-semibold">{shown.replace("-", " · ")}</h1>
          <button className="grid size-11 place-items-center disabled:opacity-25" aria-label={s.more} disabled={busy || shown >= today.slice(0, 7)} onClick={() => move(1)}><Icon name="chevronRight" size={20} /></button>
        </div>
        <div className="grid grid-cols-7 text-center text-sm">
          {s.week.map(day => <span key={day} className="py-2 text-xs text-muted">{day}</span>)}
          {monthCells(shown).map((day, i) => {
            if (!day) return <span key={i} />;
            const card = byCode.get(byDate.get(day) ?? "");
            const asks = askedOn.has(day);
            return card || asks ? <button key={day} aria-label={[day, card?.name, asks && c.list].filter(Boolean).join(" ")} disabled={busy} aria-pressed={day === (date || focus?.date)}
              onClick={() => { setDate(day); setFailed(false); }}
              className="flex min-h-12 flex-col items-center justify-center rounded-xl font-semibold text-tab aria-pressed:bg-[var(--chip-on)]">
              {Number(day.slice(-2))}<span className="serif text-[12px] text-accent">{card?.roman}{asks && "✦"}</span>
            </button> : <span key={day} className="min-h-12 pt-2 opacity-50">{Number(day.slice(-2))}</span>;
          })}
        </div>
        <p className="mt-2 text-center text-xs text-muted">{s.days} {days.length}　·　{s.unique} {new Set(byDate.values()).size}</p>
      </section>
      {selected && focus ? (
        <section className="glass flex flex-col gap-3 rounded-[26px] p-4">
          <div className="flex items-center gap-4">
            <div className="shrink-0"><TarotCardFace card={selected.card} width={76} /></div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted">{focus.date} · {t.common.entertainment}</span>
              <h2 className="serif text-lg font-bold">{selected.card.name} · {selected.card.keyword}</h2>
              {focus.echo != null && <span className="text-xs text-tab">{focus.echo ? c.echoYes : c.echoNo}</span>}
              <p className="text-sm leading-6">{selected.card.meaning}</p>
            </div>
          </div>
          <p className="text-sm">{selected.question}</p>
          <Link href={href("/journal/new")} className="btn-primary" onClick={() =>
            scratch.set("journalSource", { kind: "TAROT", label: focus.date + " · " + selected.card.name, prompt: selected.question })}>{t.result.writeFeeling}</Link>
          <button disabled={busy} className="min-h-11 text-sm text-danger" onClick={remove}>{failed ? t.common.retry : s.remove}</button>
        </section>
      ) : matters.length === 0 && <p className="px-4 text-center text-sm text-muted">{s.empty}</p>}
      <section aria-labelledby="asked" className="flex flex-col gap-2">
        <h2 id="asked" className="serif px-1 text-lg font-semibold">{c.list}</h2>
        {asked.data?.length === 0 && <p className="px-1 text-sm leading-6 text-muted">{c.listEmpty}</p>}
        {matters.map(m => <MatterRow key={m.id} matter={m} />)}
      </section>
      <div className="grid grid-cols-2 gap-2.5">
        <Link className="btn-ghost glass !px-3 text-center" href={href("/tarot/daily")}>{c.today}</Link>
        <Link className="btn-ghost glass !px-3 text-center" href={href("/ask")}>{c.title}</Link>
      </div>
      <KeepSwitch />
    </>
  );
}
