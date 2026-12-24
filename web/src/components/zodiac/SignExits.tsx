"use client";

import { AdSlot } from "@/components/AdSlot";
import { ResultExits } from "@/components/divination/ResultExits";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";
import type { SignProfile } from "@/lib/types";

/** 星座页的出口：相关测评、写进心事、分享、求助，最后是广告位。接口没回来时其他几项照常能用 */
export function SignExits({ code, name, question }: { code: string; name: string; question: string }) {
  const { t, locale } = useI18n();
  const { data } = useApi<SignProfile>(`/zodiac/${code}`, locale);
  return (
    <div className="flex w-full flex-col">
      <ResultExits recommendation={data?.recommendation ?? null} journal={{ kind: "ZODIAC", label: `${t.zodiac.title} · ${name}`, prompt: question }} />
      <AdSlot ready />
    </div>
  );
}
