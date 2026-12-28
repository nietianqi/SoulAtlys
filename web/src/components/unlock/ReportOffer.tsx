"use client";

import { Arrow } from "@/components/icons";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { quizResult } from "@/i18n/quizResult";
import { unlock } from "@/i18n/unlock";
import { useDayApi } from "@/lib/dayApi";
import { features } from "@/lib/stage";
import { offerPath, type Offer } from "@/lib/unlock";

/** 测评结果页上的深度报告入口。基础结果在它前面，已经完整。还没解锁时，付费还是看广告在报告页里选 */
export function ReportOffer({ slug, attempt }: { slug: string; attempt: number | null }) {
  const { href, locale } = useI18n();
  const u = unlock[locale];
  const o = useDayApi<Offer>(features.membership ? offerPath("REPORT", slug) : null, locale).data;
  if (!o || o.state === "CLOSED" || o.state === "NOT_READY") return null;
  const open = o.state === "OPEN";
  // 付费和广告都没有开放时不放按钮，免得点进去什么也做不了
  if (!open && !o.pay && !o.ad && !o.membership) return null;
  return (
    <section aria-label={u.name.REPORT} className="flex flex-col gap-1">
      <Link href={href(`/quiz/${slug}/report${attempt ? `?attempt=${attempt}` : ""}`)} className="btn-primary">{u.report.open}</Link>
      <p className="px-1 pt-1 text-center text-balance text-[13px] leading-5 text-muted">{open ? u.report.openHint : quizResult[locale].locked}</p>
      {!open && <Link href={href(`/quiz/${slug}/report?sample=1`)} className="min-h-11 content-center self-center px-3 text-[14px] text-tab">{u.sample}<Arrow /></Link>}
    </section>
  );
}
