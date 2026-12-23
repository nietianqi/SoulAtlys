"use client";
import { pause } from "@/i18n/pause";

import Link from "next/link";
import { StarField } from "@/components/art/StarField";
import { ThemedArt, type ArtName } from "@/components/art/ThemedArt";
import { Icon } from "@/components/icons";
import { PendingCard, TodayMood } from "@/components/journal/HomeCards";
import { fmt, useI18n } from "@/i18n/provider";
import { tokyoHour, useApi, useBrowserValue } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import { formatSlot, type Booking, type PostCard } from "@/lib/talk";
import type { DailyCard } from "@/lib/types";

export default function HomePage() {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const daily = useApi<DailyCard>("/tarot/daily", locale);
  const upcoming = useApi<Booking | undefined>(user && features.services ? "/talk/bookings/upcoming" : null, locale);
  // 回顾提醒从 M1 起就有，所以登录后都显示通知入口
  const unread = useApi<number>(user ? "/notifications/unread" : null, locale);
  const waiting = useApi<PostCard[]>(features.community ? "/community/posts?tab=waiting" : null, locale);
  // 问候语按东京时间，只在浏览器里计算（预渲染时不显示）
  const hour = useBrowserValue(tokyoHour);
  const greet =
    hour === undefined
      ? ""
      : hour < 5
        ? t.home.night
        : hour < 11
          ? t.home.morning
          : hour < 17
            ? t.home.day
            : hour < 22
              ? t.home.evening
              : t.home.night;

  const drawn = Boolean(daily.data);
  const shortcuts: { label: string; sub: string; art: ArtName; path: string }[] = [
    { label: t.home.tarot, sub: t.home.tarotSub, art: "icon-tarot", path: "/explore#tarot" },
    { label: t.home.assess, sub: t.home.assessSub, art: "icon-assess", path: "/explore#assess" },
    ...(features.services
      ? [
          { label: t.home.listen, sub: "", art: "icon-listen" as const, path: "/talk" },
          { label: t.home.counsel, sub: "", art: "icon-counsel" as const, path: "/talk?type=counsel" },
        ]
      : []),
  ];

  return (
    <main className="home-view flex flex-col">
      {/* 顶部夜空：星空层 + 水晶月亮 + 湖面 */}
      <section className="home-sky relative h-[310px] overflow-hidden bg-[linear-gradient(180deg,var(--hero-from)_0%,var(--hero-to)_100%)] text-[var(--hero-ink)]">
        <StarField count={180} />
        <div className="home-moon absolute right-2 top-14 w-[45%]">
          <ThemedArt name="hero-moon" width={190} height={176} blend={false} className="feather-radial h-auto w-full" priority />
        </div>
        <div className="absolute inset-x-0 bottom-0">
          <ThemedArt name="hero-lake" width={430} height={92} blend={false} className="home-lake h-auto w-full" priority />
          <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-b from-transparent to-[var(--bg)]" />
        </div>

        <header className="relative flex items-center justify-between px-5 pt-[max(16px,env(safe-area-inset-top))]">
          <span className="home-brand serif flex items-center gap-1.5 text-[22px] font-semibold tracking-tight">
            <Icon name="sparkle" size={20} className="text-[#f3dfaa]" />
            SoulAtlys
          </span>
          <span className="flex items-center gap-2">
            {user && (
              <Link
                href={href("/notifications")}
                aria-label={t.home.notifications}
                className="relative flex size-11 items-center justify-center rounded-full bg-white/12 backdrop-blur-md ring-1 ring-white/25"
              >
                <Icon name="bell" size={18} />
                {(unread.data ?? 0) > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-[#e0664a] px-1 text-[12px] font-semibold leading-4 text-white">
                    {unread.data}
                  </span>
                )}
              </Link>
            )}
            <Link
              href={href("/help")}
              className="flex min-h-11 items-center gap-1 rounded-full bg-white/12 px-3 text-[13px] backdrop-blur-md ring-1 ring-white/25"
            >
              <Icon name="lifebuoy" size={16} />
              {t.common.help}
            </Link>
          </span>
        </header>

        <div className="home-greeting relative mt-8 px-6">
          <h1 className="serif min-h-10 text-[34px] font-bold leading-tight tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)]">
            {greet && (user ? fmt(t.home.greetName, { greet, name: user.displayName }) : greet)}
          </h1>
          <p className="mt-2 text-[15px] text-[var(--hero-muted)]">{t.home.mood}</p>
        </div>
      </section>

      <div className="home-feed relative z-10 -mt-8 flex flex-col gap-4 px-4">
        {upcoming.data && (
          <Link
            href={href(upcoming.data.canEnter ? `/talk/room/${upcoming.data.code}` : `/talk/bookings/${upcoming.data.code}`)}
            className="glass-strong flex items-center gap-3 rounded-[22px] px-5 py-3"
          >
            <Icon name="calendar" size={22} className="text-tab" />
            <span className="flex flex-1 flex-col">
              <span className="text-[12px] text-muted">{t.home.upcoming}</span>
              <span className="text-[15px] font-semibold">
                {formatSlot(upcoming.data.startsAt, locale)} · {upcoming.data.provider.name}
              </span>
            </span>
            <span className="text-[13px] font-semibold text-tab">{upcoming.data.canEnter ? t.bookings.enter : t.bookings.status[upcoming.data.status]}</span>
          </Link>
        )}
        <Link href={href("/journal/new")} className="glass-strong flex min-h-14 items-center gap-3 rounded-full px-5 text-[16px]">
          <Icon name="pen" size={20} />
          <span className="flex-1">{t.home.write}</span>
          <Icon name="lock" size={16} className="text-soft" />
        </Link>
        <PendingCard />

        {features.services ? (
          <nav aria-label={t.tabs.explore} className="home-shortcuts grid grid-cols-4 gap-2">
            {shortcuts.map((s) => (
              <Link key={s.label} href={href(s.path)} className="flex flex-col items-center gap-1.5 rounded-2xl py-1 text-[13px] font-medium">
                <ThemedArt name={s.art} width={76} height={76} className="feather-radial size-[62px]" />
                {s.label}
              </Link>
            ))}
          </nav>
        ) : (
          <nav aria-label={t.tabs.explore} className="grid grid-cols-2 gap-3">
            {shortcuts.map((s) => (
              <Link key={s.label} href={href(s.path)} className="glass flex items-center gap-2 rounded-[24px] py-3 pl-2 pr-3">
                <ThemedArt name={s.art} width={64} height={64} className="size-16 shrink-0" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[16px] font-semibold">{s.label}</span>
                  <span className="text-[12px] leading-4 text-muted">{s.sub}</span>
                </span>
              </Link>
            ))}
          </nav>
        )}

        <TodayMood />
        <Link href={href("/pause")} className="glass flex min-h-16 items-center gap-3 rounded-[22px] px-5 py-3">
          <Icon name="heart" size={22}/><span className="flex-1">{pause[locale].title}<span className="block text-xs text-muted">{pause[locale].subtitle}</span></span>
          <Icon name="chevronRight" size={18}/>
        </Link>

        <Link href={href(drawn ? "/tarot/daily/result" : "/tarot/daily")} className="glass relative flex min-h-[150px] overflow-hidden rounded-[28px]">
          <div className="relative z-10 flex flex-col justify-center gap-4 pl-6">
            <h2 className="serif text-[26px] font-bold tracking-wide">{t.home.daily}</h2>
            <span className="glass-strong flex min-h-10 w-fit items-center gap-1 rounded-full px-4 text-[15px] font-medium">
              {drawn ? t.home.viewToday : t.home.draw}
              <Icon name="chevronRight" size={16} />
            </span>
          </div>
          <div className="absolute -right-1 bottom-0 top-0 flex w-[230px] items-center">
            <ThemedArt name="banner-cards" width={230} height={151} className="feather-left h-auto w-full" />
          </div>
        </Link>

        {features.services ? (
          <Link href={href("/bookings")} className="glass flex min-h-16 items-center gap-3 rounded-[22px] px-5">
            <Icon name="calendar" size={22} />
            <span className="flex-1 text-[16px] font-medium">{t.home.bookings}</span>
            <Icon name="chevronRight" size={18} />
          </Link>
        ) : (
          <Link href={href("/journal")} className="glass flex min-h-16 items-center gap-3 rounded-[22px] px-5">
            <Icon name="book" size={22} />
            <span className="flex-1 text-[16px] font-medium">{t.home.journal}</span>
            <span className="text-[12px] text-soft">{t.common.privateOnly}</span>
            <Icon name="chevronRight" size={18} />
          </Link>
        )}

        {waiting.data && waiting.data.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="serif text-[18px] font-semibold">{t.home.waiting}</h2>
              <Link href={href("/community")} className="flex min-h-10 items-center text-[13px] text-muted">
                <Icon name="chevronRight" size={18} />
              </Link>
            </div>
            <ul className="flex flex-col gap-2">
              {waiting.data.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <Link href={href(`/community/p/${p.id}`)} className="glass flex flex-col gap-0.5 rounded-[18px] px-4 py-3">
                    <span className="text-[15px] font-medium">{p.title}</span>
                    <span className="text-[12px] text-soft">
                      {t.directions[p.board]} · {t.langs[p.lang]} · {t.community.noReply}
                    </span>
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
