"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { pairCopy } from "@/i18n/pair";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";

/** 双人关系测评的入口卡片。没有开放时连标题一起不显示；还不知道时先占着位置，免得下面的内容往下跳 */
export function PairEntry({ title }: { title?: string }) {
  const { href, locale } = useI18n();
  const c = pairCopy[locale];
  const { data, loading } = useApi<{ open: boolean }>("/pairs/open", locale);
  if (!data?.open && !loading) return null;
  return (
    <div className={`flex flex-col gap-2.5 ${data ? "" : "invisible"}`}>
      {title && <h2 className="serif px-1 text-lg font-semibold">{title}</h2>}
      <Link href={href("/pair")} className="glass-strong flex min-h-16 items-center gap-3 rounded-[24px] px-4 py-3">
        <Icon name="pair" size={24} className="shrink-0 text-tab" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="text-[16px]">{c.title}</b><span className="text-[13px] leading-5 text-muted">{c.tag}</span></span>
        <Icon name="chevronRight" size={18} className="shrink-0" />
      </Link>
    </div>
  );
}
