"use client";

import { useEffect, useRef, useState } from "react";
import { ads } from "@/i18n/ads";
import { useI18n } from "@/i18n/provider";
import { adsenseClient, displaySlot } from "@/lib/adsense";
import { showDisplay } from "@/lib/displayAd";

/**
 * 页尾的固定广告位。只放在塔罗图鉴、星座运势和十二星座的正文之后，不放进首页、测评、倾诉、社区、日记、求助和付款页。
 * 正文出来以后（ready）才请求一次；页内换牌、换星座时留着同一条，不重复请求。没填编号、没有广告或脚本被拦时整块不显示。
 */
export function AdSlot({ ready }: { ready: boolean }) {
  const { locale } = useI18n();
  const client = adsenseClient();
  const slot = displaySlot();
  const ad = useRef<HTMLModElement>(null);
  const [seen, see] = useState(false);
  const [failed, fail] = useState(false);
  if (ready && !seen) see(true);
  const open = Boolean(client && slot) && seen && !failed;

  useEffect(() => {
    if (open && ad.current) return showDisplay(ad.current, () => fail(true));
  }, [open]);

  if (!open) return null;
  // 谷歌只允许标“广告”，也不允许用边框或装饰把广告做得像正文，所以这里不套卡片
  return (
    <aside hidden={!ready} className="flex w-full flex-col items-center gap-1.5 py-6 has-[ins[data-ad-status=unfilled]]:hidden">
      <p className="text-[11px] text-soft">{ads[locale].label}</p>
      <ins ref={ad} className="adsbygoogle" style={{ display: "block", width: "100%", height: 250 }} data-ad-client={client} data-ad-slot={slot} />
    </aside>
  );
}
