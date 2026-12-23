"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { unlock } from "@/i18n/unlock";
import { useDayApi } from "@/lib/dayApi";
import { features } from "@/lib/stage";
import { offerPath, type Offer } from "@/lib/unlock";
import { Unlock } from "./Unlock";

/** 测评结果页上的深度报告入口。基础结果在它前面，已经完整 */
export function ReportOffer({ slug, attempt }: { slug: string; attempt: number | null }) {
  const { href, locale } = useI18n();
  const u = unlock[locale];
  const offer = useDayApi<Offer>(features.membership ? offerPath("REPORT", slug) : null, locale);
  const o = offer.data;
  if (!o || o.state === "CLOSED" || o.state === "NOT_READY") return null;
  if (o.state === "OPEN") {
    return (
      <Link href={href(`/quiz/${slug}/report${attempt ? `?attempt=${attempt}` : ""}`)} className="glass-strong flex min-h-16 items-center gap-3 rounded-[22px] px-5 py-3">
        <Icon name="book" size={20} className="shrink-0 text-tab" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <strong className="text-[16px] font-semibold">{u.report.open}</strong>
          <span className="text-[13px] leading-5 text-muted">{u.report.openHint}</span>
        </span>
        <Icon name="chevronRight" size={16} className="shrink-0" />
      </Link>
    );
  }
  return (
    <Unlock offer={o} update={offer.setData} reload={offer.reload} back={`/quiz/${slug}/result`}
      extra={<Link href={href(`/quiz/${slug}/report?sample=1`)} className="flex min-h-11 items-center justify-between text-[14px] text-tab">
        {u.sample}<Icon name="chevronRight" size={16} />
      </Link>} />
  );
}
