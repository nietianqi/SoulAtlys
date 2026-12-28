"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Arrow, Icon, type IconName } from "@/components/icons";
import { TodayMood } from "@/components/journal/HomeCards";
import { TopBar } from "@/components/shell/TopBar";
import { afterPractice } from "@/i18n/afterPractice";
import { myGrowth } from "@/i18n/myGrowth";
import { pause } from "@/i18n/pause";
import { planCopy } from "@/i18n/plan";
import { portrait } from "@/i18n/portrait";
import { fmt, useI18n } from "@/i18n/provider";
import { recapCopy } from "@/i18n/recap";
import { spreads } from "@/i18n/spreads";
import { stars } from "@/i18n/stars";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { practicePath, type Tally } from "@/lib/practice";
import { RECAP_DAYS } from "@/lib/recap";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import type { Portrait } from "@/lib/types";

/** 我的成长：和自己有关的记录都从这里进。内容和数据还在各自的页面，这里只负责归类 */
export default function MyGrowthPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = myGrowth[locale];
  const mine = useApi<Portrait>(user ? "/portrait" : null, locale, String(user?.id)).data;
  const done = mine?.areas.flatMap((a) => a.quizzes).filter((q) => q.latest) ?? [];
  // 记过感觉的练习：显示做得最多的那个
  const top = useApi<Tally[]>(user ? "/practice" : null, locale, String(user?.id)).data?.find(practicePath);
  const words = afterPractice[locale];
  const row = (icon: IconName, title: string, hint: string, path: string) => (
    <li key={path}>
      <Link href={href(path)} className="flex min-h-16 items-center gap-3 py-2.5">
        <Icon name={icon} size={20} className="shrink-0 text-tab" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[16px] font-medium">{title}</span>
          <span className="text-[13px] leading-5 text-muted">{hint}</span>
        </span>
        <Icon name="chevronRight" size={18} className="shrink-0 text-soft" />
      </Link>
    </li>
  );
  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={c.title} backHref={href("/me")} />
      <div className="flex flex-col gap-6 px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <p className="rounded-[18px] bg-[var(--chip-on)] px-4 py-3 text-[14px] leading-6 text-muted">
            {c.guest}{" "}
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/my-growth")} className="text-tab underline">{t.login.submit}</Link>
          </p>
        )}
        <TodayMood />
        <Part title={c.records}>
          {row("book", c.journal, c.journalHint, "/journal")}
          {features.membership ? row("cards", c.readings, spreads[locale].archiveLead, "/tarot/spread/history") : row("cards", c.readings, stars[locale].calDesc, "/tarot/calendar")}
          <li>
            <details className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-2.5">
                <Icon name="check" size={20} className="shrink-0 text-tab" />
                <span className="flex-1 text-[16px] font-medium">{c.quizzes}{done.length > 0 && <span className="ml-2 text-[13px] font-normal text-muted">{done.length}</span>}</span>
                <Icon name="chevronRight" size={18} className="shrink-0 text-soft transition group-open:rotate-90" />
              </summary>
              {done.length === 0 ? <p className="pb-3 pl-8 text-[14px] leading-6 text-muted">
                {c.noQuiz} <Link href={href("/explore#assess")} className="inline-flex min-h-11 items-center text-tab">{t.home.assess}<Arrow /></Link>
              </p> : <ul className="pb-2 pl-8">
                {done.map((q) => <li key={q.slug}>
                  <Link href={href(`/quiz/${q.slug}/history`)} className="flex min-h-11 items-center justify-between gap-3 text-[14px]">
                    <span>{q.title}</span>
                    <span className="shrink-0 text-[13px] text-muted">{formatDate(q.latest!.createdAt, locale)} · {fmt(portrait[locale].count, { n: q.latest!.times })}</span>
                  </Link>
                </li>)}
              </ul>}
            </details>
          </li>
        </Part>
        <Part label={portrait[locale].title}>
          {row("bookmark", portrait[locale].title, mine?.seen ? fmt(portrait[locale].seen, { n: mine.seen, total: mine.total }) : c.portraitHint, "/portrait")}
        </Part>
        <Part title={c.practice}>
          {features.membership && row("sparkle", planCopy[locale].title, planCopy[locale].lead, "/plan")}
          {row("heart", c.exercises, top ? `${words.names[practicePath(top)!]} · ${fmt(top.better ? words.tallyBetter : words.tally, { n: top.times, m: top.better })}` : c.exercisesHint, "/practice")}
          {row("pen", pause[locale].title, `${pause[locale].pause} · ${pause[locale].reflect}`, "/pause")}
        </Part>
        <section aria-labelledby="mg-recap" className="flex flex-col gap-2">
          <h2 id="mg-recap" className="serif px-1 text-[18px] font-semibold">{c.recap}</h2>
          <div className="grid grid-cols-2 gap-3">
            {RECAP_DAYS.map((n) => (
              <Link key={n} href={href(`/recap?days=${n}`)} className="glass flex min-h-14 items-center justify-between gap-2 rounded-[20px] px-4 text-[15px] font-medium">
                {n === 7 ? recapCopy[locale].week : recapCopy[locale].month}
                <Icon name="chevronRight" size={16} className="shrink-0 text-soft" />
              </Link>
            ))}
          </div>
        </section>
        <p className="flex gap-2 px-1 text-[13px] leading-5 text-soft"><Icon name="lock" size={14} className="mt-0.5 shrink-0" />{t.common.privateOnly}</p>
      </div>
    </main>
  );
}

/** 只有一行时不另写标题（用 label 给读屏软件），免得同一个名字出现两次 */
function Part({ title, label = title, children }: { title?: string; label?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      {title && <h2 className="serif px-1 text-[18px] font-semibold">{title}</h2>}
      <ul className="glass divide-y divide-line rounded-[22px] px-4">{children}</ul>
    </section>
  );
}
