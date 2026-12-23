"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { planCopy } from "@/i18n/plan";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import { useSession } from "@/lib/session";
import type { Plan, PlanBrief, PlanStep } from "@/lib/plan";
import { features } from "@/lib/stage";
import { errorText } from "@/lib/talk";

/** 一天要做的事：说明加上从结果里来的具体做法 */
export function StepText({ step }: { step: PlanStep }) {
  const { locale } = useI18n();
  const kind = planCopy[locale].kinds[step.kind];
  return (
    <div className="text-[15px] leading-7">
      <p>{fmt(kind.body, { label: step.label ?? "" })}</p>
      {step.text && <p className="mt-2 rounded-2xl bg-[var(--chip-on)] px-4 py-3">{step.text}</p>}
    </div>
  );
}

/** 深度报告里的领取按钮。这套测评已经有进行中的计划时，直接去那一份 */
export function ClaimPlan({ slug, attempt }: { slug: string; attempt: number }) {
  const { t, href, locale } = useI18n();
  const c = planCopy[locale];
  const router = useRouter();
  const mine = useDayApi<PlanBrief[]>("/plans", locale);
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  const going = mine.data?.find((p) => p.slug === slug && p.status === "ACTIVE");
  if (going) return <Link href={href(`/plan/${going.id}`)} className="btn-primary mt-2">{c.go}</Link>;
  return (
    <div className="mt-2 flex flex-col gap-2">
      <button type="button" disabled={busy || mine.loading} className="btn-primary" onClick={async () => {
        wait(true);
        fail(null);
        try {
          const plan = await api<Plan>("/plans", { method: "POST", body: { slug, attempt }, locale });
          router.push(href(`/plan/${plan.id}`));
        } catch (e) {
          fail(errorText(t, e));
        } finally {
          wait(false);
        }
      }}>{busy ? t.common.loading : c.claim}</button>
      {error && <p role="alert" className="text-center text-[13px] text-danger">{error}</p>}
      <p className="text-center text-[13px] leading-6 text-muted">{c.claimHint}</p>
    </div>
  );
}

/** 首页：今天有能做的一步时才出现 */
export function PlanToday() {
  const { href, locale } = useI18n();
  const { user } = useSession();
  const c = planCopy[locale];
  const mine = useDayApi<PlanBrief[]>(user && features.membership ? "/plans" : null, locale);
  const plan = mine.data?.find((p) => p.ready && p.next && p.kind);
  if (!plan) return null;
  return (
    <Link href={href(`/plan/${plan.id}`)} className="glass-strong flex min-h-16 items-center gap-3 rounded-[22px] px-4 py-3">
      <Icon name="check" size={22} className="shrink-0 text-tab" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold leading-6">{c.today}</span>
        <span className="text-[12px] leading-5 text-muted">{fmt(c.day, { n: plan.next! })} · {c.kinds[plan.kind!].title}</span>
      </span>
      <span className="shrink-0 text-[13px] font-semibold text-tab">{c.todayGo}</span>
    </Link>
  );
}
