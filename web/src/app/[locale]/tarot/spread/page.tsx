"use client";

import Link from "next/link";
import { TopBar } from "@/components/shell/TopBar";
import { Icon } from "@/components/icons";
import { spreads } from "@/i18n/spreads";
import { fmt, useI18n } from "@/i18n/provider";
import { useDayApi } from "@/lib/dayApi";
import { features } from "@/lib/stage";
import { SPREAD_GROUPS, spreadPath, type SpreadBrief } from "@/lib/spread";
import { offerPath, type Offer } from "@/lib/unlock";

/** 牌阵列表。每日指引就是每日一牌，免费；其余按类别排 */
export default function SpreadsPage() {
  const { t, href, locale } = useI18n();
  const c = spreads[locale];
  const list = useDayApi<SpreadBrief[]>("/tarot/spreads", locale);
  const offer = useDayApi<Offer>(features.membership ? offerPath("SPREAD") : null, locale).data;
  const row = "glass flex min-h-[76px] items-center gap-3 rounded-[22px] px-4 py-3";

  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={href("/explore#tarot")} />
      <div className="flex flex-col gap-5 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.lead}</p>
        {offer?.state === "OPEN" && <p role="status" className="glass-strong rounded-2xl px-4 py-3 text-sm leading-6 text-tab">
          {offer.via === "MEMBER" ? c.member : fmt(c.credits, { n: offer.left })}
        </p>}
        {list.loading && <p className="min-h-dvh text-center text-muted">{t.common.loading}</p>}
        {list.error && <button type="button" className="btn-ghost glass" onClick={list.reload}>{t.common.retry}</button>}
        {list.data && SPREAD_GROUPS.map((group) => (
          <section key={group} aria-labelledby={group} className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
            <h2 id={group} className="serif px-1 text-lg font-semibold lg:col-span-2">{c.groups[group]}</h2>
            {group === "DAILY" && <Link href={href("/tarot/daily")} className={row}>
              <Icon name="sparkle" size={22} className="shrink-0 text-accent" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="text-[16px]">{c.daily}</b>
                <span className="text-[13px] leading-5 text-muted">{c.dailyLead}</span>
              </span>
              <Icon name="chevronRight" size={18} className="shrink-0" />
            </Link>}
            {list.data!.filter((s) => s.group === group).map((s) => (
              <Link key={s.code} href={href(spreadPath(s.code))} className={row}>
                <Icon name="cards" size={22} className="shrink-0 text-accent" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="text-[16px]">{s.title}</b>
                  <span className="text-[13px] leading-5 text-muted">{s.lead}</span>
                  <span className={`text-[12px] ${s.id ? "text-tab" : "text-soft"}`}>{fmt(c.count, { n: s.size })} · {s.id ? c.drawn : s.used ? c.used : c.period[s.period]}</span>
                </span>
                <Icon name="chevronRight" size={18} className="shrink-0" />
              </Link>
            ))}
          </section>
        ))}
        <Link href={href("/tarot/spread/history")} className="btn-ghost glass"><Icon name="calendar" size={18} />{c.archive}</Link>
        <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
      </div>
    </main>
  );
}
