"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { headline, MoodButtons, useAgo } from "@/components/journal/parts";
import { myGrowth } from "@/i18n/myGrowth";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi, useBrowserValue } from "@/lib/hooks";
import { tokyoDate } from "@/lib/records";
import { useSession } from "@/lib/session";
import type { JournalEntry, MoodDay } from "@/lib/types";

const HIDE = "sa.hidePending";

/**
 * 首页的待回顾（PRD F03“继续行动”）：写了下一步、还没试的记录，最早写下的排在前面。
 * 隐私隐藏模式只显示数量，设置保存在这台设备上。
 */
export function PendingCard({ empty = null }: { /** 没有待回顾时显示什么 */ empty?: ReactNode }) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const pending = useApi<JournalEntry[]>(user ? "/entries/pending" : null, locale);
  const stored = useBrowserValue(() => localStorage.getItem(HIDE));
  const [hidden, setHidden] = useState<boolean | null>(null);
  const ago = useAgo();
  const list = pending.data ?? [];
  if (!user) return null;
  if (list.length === 0) return pending.data ? empty : null;
  const isHidden = hidden ?? stored === "1";
  const toggle = () => {
    setHidden(!isHidden);
    localStorage.setItem(HIDE, isHidden ? "0" : "1");
  };

  // 只写了一个小行动的，标题就是行动本身；改说它来自哪套测评
  const origin = (e: JournalEntry) =>
    e.title ?? (e.sourceKind === "QUIZ" && e.sourceLabel && !e.fact && !e.feeling
      ? fmt(t.journal.from, { source: e.sourceLabel }) : headline(e, t.journal.untitled));

  return (
    <section aria-labelledby="home-pending" className="glass-strong flex flex-col gap-1 rounded-[22px] px-4 py-3">
      <div className="flex items-center justify-between">
        <h2 id="home-pending" className="serif text-[17px] font-semibold">
          {t.journal.pending}
          <span className="ml-2 text-[13px] font-normal text-muted">{list.length}</span>
        </h2>
        <button type="button" onClick={toggle} aria-pressed={isHidden} className="min-h-10 px-1 text-[12px] text-muted">
          {isHidden ? t.journal.show : t.journal.hide}
        </button>
      </div>
      {isHidden ? (
        <Link href={href("/journal")} className="flex min-h-11 items-center gap-2 text-[15px]">
          <Icon name="lock" size={15} className="text-soft" />
          <span className="flex-1">{fmt(t.journal.pendingCount, { n: list.length })}</span>
          <Icon name="chevronRight" size={16} />
        </Link>
      ) : (
        <ul className="flex flex-col">
          {list.slice(0, 2).map((e) => (
            <li key={e.id}>
              <Link href={href(`/journal/${e.id}`)} className="flex min-h-14 items-center gap-3 border-t border-line py-2 first:border-t-0">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{e.nextStep}</span>
                  <span className="truncate text-[12px] text-muted">
                    {origin(e)} · {ago(e.stepAt)}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-tab">{t.journal.goReview}</span>
              </Link>
            </li>
          ))}
          {list.length > 2 && (
            <li>
              <Link href={href("/journal")} className="flex min-h-10 items-center justify-end gap-1 text-[12px] text-muted">
                {fmt(t.journal.pendingCount, { n: list.length })}
                <Icon name="chevronRight" size={14} />
              </Link>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

/** 首页“今天的状态”：点一下记下今天（东京日期）的状态；未登录先去看情绪日历的示例 */
export function TodayMood() {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const { user } = useSession();
  const today = useBrowserValue(() => tokyoDate());
  const day = useApi<MoodDay[]>(user && today ? `/moods?from=${today}&to=${today}` : null, locale);
  const [busy, setBusy] = useState(false);
  const current = day.data?.[0] ?? null;

  const pick = async (mood: number) => {
    if (!user || !today) {
      scratch.set("returnTo", "/journal/calendar");
      router.push(href("/journal/calendar"));
      return;
    }
    setBusy(true);
    try {
      await api(`/moods/${today}`, { method: "PUT", body: { mood, note: current?.note ?? "" } });
      day.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="home-mood" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id="home-mood" className="serif text-[18px] font-semibold">
          {t.mood.today}
        </h2>
        <Link href={href("/journal/calendar")} className="flex shrink-0 min-h-10 items-center gap-0.5 text-[13px] text-muted">
          {t.mood.title}
          <Icon name="chevronRight" size={16} />
        </Link>
      </div>
      <MoodButtons value={current?.mood ?? null} onPick={pick} disabled={busy} />
      {/* 今天记下的是低落（0、1 两档）才出现 */}
      {current && current.mood !== null && current.mood < 2 && (
        <Link href={href("/practice")} className="flex min-h-11 items-center gap-1.5 px-1 text-[14px] text-tab">
          <Icon name="heart" size={16} className="shrink-0" />{myGrowth[locale].low}<Icon name="chevronRight" size={16} className="shrink-0" />
        </Link>
      )}
    </section>
  );
}
