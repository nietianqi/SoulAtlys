"use client";

import Link from "next/link";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { moodColor, tone } from "@/components/community/PostTile";
import { caring } from "@/i18n/caring";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi, useBrowserValue, useOnLeave } from "@/lib/hooks";
import { tokyoDate } from "@/lib/records";
import { useSession } from "@/lib/session";
import { FEELINGS, errorText, type Mood } from "@/lib/talk";
import type { MoodDay } from "@/lib/types";

/**
 * 今日心情：选一个就记下，默认只有自己能看到；之后可以写一句、匿名说给大家听、看同样心情的人，或去情绪日历。
 * 没登录也能选，只是不保存。切换账号时由外面换 key，不留下上一个人的选择。
 */
export function TodayFeeling({ onSame }: { onSame: (mood: Mood) => void }) {
  const { t, href, locale } = useI18n();
  const c = caring[locale].feeling;
  const { user } = useSession();
  const today = useBrowserValue(() => tokyoDate());
  const day = useApi<MoodDay[]>(user && today ? `/moods?from=${today}&to=${today}` : null, locale);
  const [guest, setGuest] = useState<Mood | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [noted, setNoted] = useState(false);
  const [crisis, setCrisis] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useOnLeave(() => {
    setDraft(null);
    setNoted(false);
    setCrisis(false);
    setErr(null);
  });

  const current = day.data?.[0] ?? null;
  const picked = user ? (current?.feeling ?? null) : guest;
  const note = draft ?? current?.note ?? "";

  const save = async (feeling: Mood, text: string | null) => {
    if (!user) {
      setGuest(feeling);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ day: MoodDay; crisis: boolean }>("/moods/today/feeling", { method: "PUT", body: { feeling, note: text } });
      day.setData([r.day]);
      setNoted(text !== null);
      if (text !== null) {
        setDraft(null);
        setCrisis(r.crisis);
      }
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="feeling" className="glass-strong flex flex-col gap-3 rounded-[20px] px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="feeling" className="text-[13px] font-semibold text-muted">
          {c.title}
        </h2>
        <Link href={href("/journal/calendar")} className="-my-2 flex min-h-10 shrink-0 items-center gap-0.5 text-[12px] text-muted">
          {c.calendar}
          <Icon name="chevronRight" size={14} />
        </Link>
      </div>
      <p className="serif text-[17px] font-semibold leading-6">{c.ask}</p>
      <div className="grid grid-cols-3 gap-2">
        {FEELINGS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={picked === m}
            disabled={busy || (Boolean(user) && !day.data)}
            onClick={() => save(m, null)}
            style={tone(moodColor[m])}
            className={`tone min-h-11 rounded-[14px] px-2 py-1 text-[14px] leading-5 break-keep transition disabled:opacity-60 ${picked === m ? "font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}
          >
            {t.community.moods[m]}
          </button>
        ))}
      </div>
      {err && <p className="text-[13px] text-danger">{err}</p>}
      {picked && (
        <>
          <p role="status" className="flex items-start gap-1.5 text-[12px] leading-5 text-muted">
            <Icon name="lock" size={13} className="mt-[3px] shrink-0" />
            {user ? (
              c.saved
            ) : (
              <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/community")} className="underline">
                {c.guest}
              </Link>
            )}
          </p>
          {user && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void save(picked, note);
              }}
            >
              <input
                value={note}
                maxLength={200}
                aria-label={c.placeholder}
                placeholder={c.placeholder}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setNoted(false);
                }}
                className="field !min-h-11 min-w-0 flex-1 !py-1.5 !text-[15px]"
              />
              <button type="submit" disabled={busy || note.trim() === (current?.note ?? "")} className="btn-ghost glass !min-h-11 shrink-0 !px-4 !text-[14px]">
                {noted ? c.noted : c.save}
              </button>
            </form>
          )}
          {crisis && <HelpResources compact />}
          <div className="grid grid-cols-2 gap-2 text-[13px] font-semibold">
            <Link href={href(`/community/new?kind=HOLE&mood=${picked}`)} className="glass flex min-h-11 items-center justify-center rounded-full px-3 text-center leading-5 break-keep">
              {c.share}
            </Link>
            <button type="button" onClick={() => onSame(picked)} className="glass flex min-h-11 items-center justify-center rounded-full px-3 text-center leading-5 break-keep">
              {c.same}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
