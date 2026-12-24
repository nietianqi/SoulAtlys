"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { planCopy } from "@/i18n/plan";
import { fmt, useI18n } from "@/i18n/provider";
import { useDayApi } from "@/lib/dayApi";
import { scratch } from "@/lib/hooks";
import { dayLabel } from "@/lib/matter";
import type { PlanBrief } from "@/lib/plan";
import { useSession } from "@/lib/session";

/** 我的七天计划：进行中的在上面，做完的留着看 */
export default function PlansPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = planCopy[locale];
  const { data, loading, error, reload } = useDayApi<PlanBrief[]>(user ? "/plans" : null, locale);
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.mine} backHref={href("/my-growth")} />
      <div className="flex flex-col gap-5 px-4">
        <p className="px-1 text-sm leading-6 text-muted">{c.lead}</p>
        {ready && !user && <>
          <p className="text-center text-muted">{c.guest}</p>
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/plan")} className="btn-primary">{t.login.submit}</Link>
        </>}
        {loading && !data && <p className="text-center text-muted">{t.common.loading}</p>}
        {error && user && <button type="button" onClick={reload} className="btn-ghost glass">{t.common.error} {t.common.retry}</button>}
        {data?.length === 0 && <>
          <p className="glass rounded-[22px] px-4 py-4 text-[15px] leading-7">{c.empty}</p>
          <Link href={href("/explore#assess")} className="btn-primary">{c.emptyGo}</Link>
        </>}
        {(["ACTIVE", "DONE"] as const).map((status) => {
          const list = data?.filter((p) => p.status === status) ?? [];
          return list.length > 0 && (
            <section key={status} aria-labelledby={status} className="flex flex-col gap-2.5">
              <h2 id={status} className="serif px-1 text-lg font-semibold">{status === "ACTIVE" ? c.active : c.finished}</h2>
              {list.map((p) => (
                <Link key={p.id} href={href(`/plan/${p.id}`)} className="glass flex min-h-[76px] items-center gap-3 rounded-[22px] px-4 py-3">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="text-[16px]">{p.title}</b>
                    <span className="text-[13px] leading-5 text-muted">{p.next && p.kind ? `${fmt(c.day, { n: p.next })} · ${c.kinds[p.kind].title}` : fmt(c.progress, { done: p.done, skipped: p.skipped })}</span>
                    <span className="text-[12px] text-soft">{dayLabel(p.startOn, locale)}{p.finishOn && ` – ${dayLabel(p.finishOn, locale)}`}</span>
                  </span>
                  <Icon name="chevronRight" size={18} className="shrink-0" />
                </Link>
              ))}
            </section>
          );
        })}
      </div>
    </main>
  );
}
