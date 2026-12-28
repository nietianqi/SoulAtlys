"use client";
import { pause } from "@/i18n/pause";

import Link from "next/link";
import { Arrow, Icon } from "@/components/icons";
import { headline, MoodDot, useAgo } from "@/components/journal/parts";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { JournalEntry } from "@/lib/types";

/** 我的心事（PRD F03）：待回顾排在前面，下面是全部记录；情绪日历从这里进 */
export default function JournalPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const entries = useApi<JournalEntry[]>(user ? "/entries" : null, locale);
  const ago = useAgo();
  const pending = (entries.data ?? []).filter((e) => e.pending).sort((a, b) => (a.stepAt ?? "").localeCompare(b.stepAt ?? ""));

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.journal.title} backHref={href("/my-growth")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <Link href={href("/journal/new")} onClick={() => scratch.remove("journalSource")} className="glass-strong flex min-h-14 items-center gap-3 rounded-full px-5">
          <Icon name="pen" size={20} />
          <span className="flex-1">{t.journal.new}</span>
          <Icon name="lock" size={16} className="text-soft" />
        </Link>
        <Link href={href("/pause")} className="glass flex min-h-14 items-center rounded-[22px] px-5">{pause[locale].reflect} · {pause[locale].week}<Arrow /></Link>
        <Link href={href("/journal/calendar")} className="glass flex min-h-14 items-center gap-3 rounded-[22px] px-5">
          <Icon name="calendar" size={20} />
          <span className="flex-1 text-[15px]">{t.mood.title}</span>
          <span className="flex items-center gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <MoodDot key={i} level={i} size={7} />
            ))}
          </span>
          <Icon name="chevronRight" size={18} />
        </Link>

        {ready && !user && (
          <div className="mt-6 flex flex-col items-center gap-4 text-center">
            <p className="text-[14px] leading-6 text-muted">{t.journal.loginFirst}</p>
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/journal")} className="btn-primary">
              {t.login.submit}
            </Link>
          </div>
        )}
        {entries.loading && <p className="mt-10 text-center text-muted">{t.common.loading}</p>}
        {entries.error && <p className="mt-10 text-center text-danger">{t.common.error}</p>}

        {entries.data && (
          <section aria-labelledby="pending" className="flex flex-col gap-2">
            <h2 id="pending" className="serif px-1 text-[18px] font-semibold">
              {t.journal.pending}
              <span className="ml-2 text-[13px] font-normal text-muted">{pending.length || ""}</span>
            </h2>
            {pending.length === 0 && <p className="px-1 text-[13px] text-muted">{t.journal.pendingEmpty}</p>}
            <ul className="flex flex-col gap-2">
              {pending.map((e) => (
                <li key={e.id}>
                  <Link href={href(`/journal/${e.id}`)} className="glass-strong flex items-center gap-3 rounded-[20px] px-4 py-3">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-semibold">{e.nextStep}</span>
                      <span className="truncate text-[12px] text-muted">
                        {e.title ?? headline(e, t.journal.untitled)} · {ago(e.stepAt)}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-tab">{t.journal.goReview}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {entries.data && (
          <section aria-labelledby="all" className="flex flex-col gap-2">
            <h2 id="all" className="serif px-1 text-[18px] font-semibold">
              {t.journal.all}
            </h2>
            {entries.data.length === 0 && <p className="px-1 text-[14px] text-muted">{t.journal.empty}</p>}
            <ul className="flex flex-col gap-2">
              {entries.data.map((e) => (
                <li key={e.id}>
                  <Link href={href(`/journal/${e.id}`)} className="glass flex flex-col gap-1 rounded-[20px] px-4 py-3">
                    <span className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                      <span>{formatDate(e.createdAt, locale)}</span>
                      {e.topic && <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">{t.directions[e.topic]}</span>}
                      {e.sourceKind && <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">{t.journal.sources[e.sourceKind]}</span>}
                      {e.status === "ENDED" && <span className="rounded-full border border-current px-2 py-0.5">{t.journal.ended}</span>}
                      {e.pending && <span className="font-semibold text-tab">{t.journal.pending}</span>}
                    </span>
                    <span className="line-clamp-2 text-[15px] leading-6">{headline(e, t.journal.untitled)}</span>
                    {e.reviews > 0 && <span className="text-[12px] text-soft">{fmt(t.journal.counts, { reviews: e.reviews, tried: e.tried })}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
