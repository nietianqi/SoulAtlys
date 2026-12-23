"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Glyph, Notice, Segmented } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { errorText, formatSlot, type Booking, type BookingStatus } from "@/lib/talk";

type Tab = "upcoming" | "past" | "cancelled";
const groups: Record<Tab, BookingStatus[]> = {
  upcoming: ["CONFIRMING", "BOOKED", "IN_PROGRESS", "NO_SHOW_REVIEW", "LOCKED"],
  past: ["COMPLETED"],
  cancelled: ["CANCELLED", "LOCK_EXPIRED"],
};

/** 我的预约（PRD F10）：即将开始、已结束、已取消 */
export default function BookingsPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const { data, error } = useApi<Booking[]>(user ? "/talk/bookings" : null, locale);
  const [tab, setTab] = useState<Tab>("upcoming");
  const list = (data ?? [])
    .filter((b) => groups[tab].includes(b.status))
    .sort((a, b) => (tab === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt)));

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.bookings.title} backHref={href("/")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <div className="mt-8 flex flex-col items-center gap-4 text-center">
            <p className="text-[14px] text-muted">{t.talk.loginFirst}</p>
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/bookings")} className="btn-primary">
              {t.login.submit}
            </Link>
          </div>
        )}
        {user && (
          <Segmented
            label={t.bookings.title}
            value={tab}
            onChange={setTab}
            options={[
              { value: "upcoming", label: t.bookings.upcoming },
              { value: "past", label: t.bookings.past },
              { value: "cancelled", label: t.bookings.cancelled },
            ]}
          />
        )}
        {error && <Notice tone="danger">{errorText(t, error)}</Notice>}
        {data && list.length === 0 && (
          <div className="mt-6 flex flex-col items-center gap-4 text-center">
            <p className="text-[14px] text-muted">{t.bookings.empty}</p>
            <Link href={href("/talk")} className="btn-ghost glass">
              {t.bookings.find}
            </Link>
          </div>
        )}
        <ul className="flex flex-col gap-3">
          {list.map((b) => (
            <li key={b.code}>
              <Link href={href(b.status === "LOCKED" ? `/talk/book/${b.code}` : b.status === "CONFIRMING" ? `/talk/bookings/${b.code}/result` : `/talk/bookings/${b.code}`)} className="glass flex items-center gap-3 rounded-[22px] p-4">
                <Glyph text={b.provider.glyph} size={44} />
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold">{b.provider.name}</span>
                    <span className="rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[12px] text-muted">{t.bookings.status[b.status]}</span>
                  </span>
                  <span className="text-[13px]">{formatSlot(b.startsAt, locale)}</span>
                  <span className="text-[12px] text-soft">
                    {b.kind === "COUNSELOR" ? t.talk.counsel : t.talk.listen} · {t.langs[b.lang]} · {t.modes[b.mode]}
                  </span>
                </span>
                {b.canEnter ? (
                  <span className="rounded-full bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] px-3 py-1.5 text-[12px] font-semibold text-[var(--on-primary)]">
                    {t.bookings.enter}
                  </span>
                ) : (
                  <Icon name="chevronRight" size={18} className="text-soft" />
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
