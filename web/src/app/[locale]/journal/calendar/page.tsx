"use client";

import Link from "next/link";
import { useState } from "react";
import { moodColor } from "@/components/community/PostTile";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { formatLocal, MoodButtons, MoodDot } from "@/components/journal/parts";
import { TopBar } from "@/components/shell/TopBar";
import type { Messages } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi, useBrowserValue } from "@/lib/hooks";
import { monthCells, monthRange, shiftMonth, tokyoDate, TOPICS, type Topic } from "@/lib/records";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";
import type { MoodDay, TimelineItem } from "@/lib/types";

/** 未登录时的示例：只用来说明日历长什么样，不是任何人的数据 */
const EXAMPLE: Record<number, number> = { 1: 2, 2: 1, 4: 2, 5: 3, 8: 0, 9: 1, 11: 2, 12: 3, 15: 4, 16: 3, 18: 2, 19: 2 };

/**
 * 情绪日历和行动时间线（PRD F03）：按东京日期每天记一个自述状态，可改、可删，没记的日子显示“未记录”。
 * 点选日期看当天的状态和行动；时间线按主题筛选。状态和备注只对本人可见。
 */
export default function MoodCalendarPage() {
  const today = useBrowserValue(() => tokyoDate());
  if (today === undefined) return <main className="min-h-dvh" />;
  return <Calendar today={today} />;
}

function Calendar({ today }: { today: string }) {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [topic, setTopic] = useState<Topic | "NONE" | null>(null);
  const [crisis, setCrisis] = useState(false);
  const { from, to } = monthRange(ym);
  const moods = useApi<MoodDay[]>(user ? `/moods?from=${from}&to=${to}` : null, locale);
  const timeline = useApi<TimelineItem[]>(user ? `/timeline?from=${from}&to=${to}` : null, locale);

  const guest = ready && !user;
  const byDate = new Map<string, MoodDay>();
  if (guest) {
    for (const [d, mood] of Object.entries(EXAMPLE)) {
      const date = `${ym}-${String(d).padStart(2, "0")}`;
      if (date <= today) byDate.set(date, { date, mood, note: null, feeling: null });
    }
  }
  for (const m of moods.data ?? []) byDate.set(m.date, m);
  const items = (timeline.data ?? []).map((v) => ({ ...v, date: tokyoDate(new Date(v.at)) }));
  const actionDays = new Set(items.map((v) => v.date));
  const shown = items.filter((v) => topic === null || (topic === "NONE" ? v.topic === null : v.topic === topic));

  const [y, m] = ym.split("-").map(Number);
  const monthTitle = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
  const dayLabel = (date: string) =>
    new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const go = (delta: number) => {
    const next = shiftMonth(ym, delta);
    setYm(next);
    setDay(next === today.slice(0, 7) ? today : `${next}-01`);
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.mood.title} backHref={href("/my-growth")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <section className="glass-strong flex flex-col gap-3 rounded-[24px] px-3 py-4">
          <div className="flex items-center justify-between px-1">
            <button type="button" onClick={() => go(-1)} aria-label={t.mood.prev} className="flex size-11 items-center justify-center rounded-full">
              <Icon name="chevronLeft" size={20} />
            </button>
            <h1 className="serif text-[18px] font-semibold">
              {monthTitle}
              {guest && <span className="ml-2 rounded-full bg-[var(--chip-on)] px-2 py-0.5 align-middle text-[12px] font-normal">{t.mood.example}</span>}
            </h1>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={ym >= today.slice(0, 7)}
              aria-label={t.mood.next}
              className="flex size-11 items-center justify-center rounded-full disabled:opacity-30"
            >
              <Icon name="chevronRight" size={20} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthTitle}>
            {t.mood.weekdays.map((w, i) => (
              <span key={i} className="text-[12px] text-soft" role="columnheader">
                {w}
              </span>
            ))}
            {monthCells(ym).map((date, i) => {
              if (!date) return <span key={`x${i}`} />;
              const md = byDate.get(date);
              const future = date > today;
              const selected = !guest && date === day;
              const label = `${dayLabel(date)} · ${said(t, md)}`;
              return (
                <button
                  key={date}
                  type="button"
                  role="gridcell"
                  disabled={future || guest}
                  aria-label={label}
                  aria-selected={selected}
                  onClick={() => setDay(date)}
                  className={`relative flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[13px] disabled:cursor-default ${
                    selected ? "bg-[var(--chip-on)] ring-2 ring-[var(--tab-active)]" : ""
                  } ${future ? "opacity-30" : ""} ${date === today ? "font-bold" : ""}`}
                >
                  {Number(date.slice(8))}
                  {md?.mood != null ? (
                    <MoodDot level={md.mood} size={9} />
                  ) : md?.feeling ? (
                    // 只在社区签到过心情的日子：用心情的颜色画一个圈，不换算成五档状态
                    <span aria-hidden="true" style={{ background: moodColor[md.feeling].bg, borderColor: moodColor[md.feeling].fg }} className="size-[9px] rounded-full border-[1.5px]" />
                  ) : (
                    <span className="size-[9px]" />
                  )}
                  {actionDays.has(date) && <span aria-hidden="true" className="absolute bottom-0.5 h-0.5 w-3 rounded-full bg-[var(--ink)] opacity-40" />}
                </button>
              );
            })}
          </div>
          <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-1 text-[12px] text-muted">
            {t.mood.levels.map((l, i) => (
              <li key={l} className="flex items-center gap-1">
                <MoodDot level={i} size={8} />
                {l}
              </li>
            ))}
          </ul>
        </section>

        {guest && (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="text-[13px] leading-6 text-muted">{t.mood.exampleHint}</p>
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/journal/calendar")} className="btn-primary">
              {t.login.submit}
            </Link>
          </div>
        )}

        {user && (
          <>
            {crisis && (
              <section className="glass-strong flex flex-col gap-2 rounded-[22px] px-4 py-4">
                <h2 className="serif text-[18px] font-bold">{t.journal.crisis}</h2>
                <p className="text-[13px] leading-6 text-muted">{t.journal.crisisBody}</p>
                <HelpResources />
              </section>
            )}
            <DaySheet
              key={`${day}:${byDate.get(day)?.mood ?? "-"}:${byDate.get(day)?.note ?? ""}`}
              date={day}
              label={dayLabel(day)}
              current={byDate.get(day) ?? null}
              onChanged={(c) => {
                setCrisis(c);
                moods.reload();
              }}
            />

            <section aria-labelledby="day-actions" className="flex flex-col gap-2">
              <h2 id="day-actions" className="px-1 text-[14px] font-semibold">
                {t.mood.dayActions}
              </h2>
              <Actions items={items.filter((v) => v.date === day)} empty={t.mood.noActions} />
            </section>

            <section aria-labelledby="timeline" className="flex flex-col gap-2">
              <h2 id="timeline" className="serif px-1 text-[18px] font-semibold">
                {t.mood.timeline}
              </h2>
              <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1">
                {([null, ...TOPICS, "NONE"] as const).map((code) => (
                  <button
                    key={code ?? "all"}
                    type="button"
                    aria-pressed={topic === code}
                    onClick={() => setTopic(code)}
                    className={`glass min-h-9 shrink-0 rounded-full px-3 text-[12px] ${topic === code ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : "text-muted"}`}
                  >
                    {code === null ? t.mood.allTopics : code === "NONE" ? t.journal.topicNone : t.directions[code]}
                  </button>
                ))}
              </div>
              <Actions items={shown} empty={t.mood.empty} withDate />
            </section>
          </>
        )}

        <p className="flex items-start gap-1.5 px-1 text-[12px] leading-5 text-soft">
          <Icon name="lock" size={13} className="mt-0.5 shrink-0" />
          {t.mood.onlyMe}
        </p>
      </div>
    </main>
  );
}

/** 这一天记了什么：五档状态和社区里签到的心情都有时一起写 */
function said(t: Messages, day: MoodDay | null | undefined): string {
  const parts = [day?.mood != null && t.mood.levels[day.mood], day?.feeling && t.community.moods[day.feeling]].filter(Boolean);
  return parts.length ? parts.join(" · ") : t.mood.unrecorded;
}

/** 选中日期的状态：五选一，备注可空；保存后同一天只留最后的值，删除后回到“未记录” */
function DaySheet({ date, label, current, onChanged }: { date: string; label: string; current: MoodDay | null; onChanged: (crisis: boolean) => void }) {
  const { t } = useI18n();
  const [mood, setMood] = useState<number | null>(current?.mood ?? null);
  const [note, setNote] = useState(current?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty = mood !== null && (mood !== current?.mood || note.trim() !== (current?.note ?? ""));

  const save = async () => {
    if (mood === null) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ crisis: boolean }>(`/moods/${date}`, { method: "PUT", body: { mood, note } });
      onChanged(r.crisis);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const clear = async () => {
    setBusy(true);
    try {
      await api(`/moods/${date}`, { method: "DELETE" });
      onChanged(false);
    } catch (e) {
      setErr(errorText(t, e));
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="day" className="glass flex flex-col gap-3 rounded-[22px] px-4 py-4">
      <h2 id="day" className="flex items-baseline justify-between">
        <span className="text-[16px] font-semibold">{label}</span>
        <span className="text-[12px] text-muted">{said(t, current)}</span>
      </h2>
      <MoodButtons value={mood} onPick={setMood} disabled={busy} />
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] text-muted">{t.mood.note}</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={t.mood.notePlaceholder} className="field rounded-full text-[16px]" />
      </label>
      {err && (
        <p role="alert" className="text-sm text-danger">
          {err}
        </p>
      )}
      <div className="flex gap-2">
        {current && (
          <button type="button" onClick={clear} disabled={busy} className="glass min-h-11 flex-1 rounded-full text-[13px] text-danger">
            {t.mood.clear}
          </button>
        )}
        <button type="button" onClick={save} disabled={!dirty || busy} className="btn-primary flex-1 !min-h-11 !text-[15px]">
          {t.mood.save}
        </button>
      </div>
    </section>
  );
}

function Actions({ items, empty, withDate }: { items: (TimelineItem & { date: string })[]; empty: string; withDate?: boolean }) {
  const { t, href, locale } = useI18n();
  if (items.length === 0) return <p className="px-1 text-[13px] text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((v) => (
        <li key={v.id}>
          <Link href={href(`/journal/${v.entryId}`)} className="glass flex flex-col gap-0.5 rounded-[18px] px-4 py-3">
            <span className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
              <span>{withDate ? formatLocal(v.at, locale) : new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(v.at))}</span>
              <span className="font-semibold text-[var(--ink)]">{t.journal.events[v.kind]}</span>
              {v.topic && <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">{t.directions[v.topic]}</span>}
            </span>
            {v.step && <span className="text-[14px] leading-6">{v.step}</span>}
            {v.note && <span className="text-[13px] leading-6 text-muted">{v.note}</span>}
            {v.title && <span className="truncate text-[12px] text-soft">{v.title}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
