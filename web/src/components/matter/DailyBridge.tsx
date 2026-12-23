"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { sceneTheme, type MatterBrief } from "@/lib/matter";
import { useSession } from "@/lib/session";
import type { DailyCard } from "@/lib/types";

/** 每日一牌结果页：把今天的牌放到正惦记着的一件事上，或者为一件具体的事单独抽一张 */
export function DailyBridge({ card }: { card: string }) {
  const { t, href, locale } = useI18n();
  const c = scenes[locale];
  const { user } = useSession();
  const list = useApi<MatterBrief[]>(user ? "/matters" : null, locale, String(user?.id));
  const open = list.data?.find((m) => m.status === "OPEN");
  const [placed, setPlaced] = useState<{ id: number; card: string; reading: string } | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const place = async () => {
    if (!open) return;
    setState("busy");
    try {
      // 只换解读的主题，不会重新抽牌
      const day = await api<DailyCard>(`/tarot/daily?theme=${sceneTheme(open.scene)}`, { locale });
      setPlaced({ id: open.id, card: day.card.code, reading: day.reading ?? day.card.meaning });
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  const shown = open && placed?.id === open.id && placed.card === card ? placed : null;
  return (
    <section className="glass flex w-full flex-col rounded-[24px] px-5 py-2">
      {open && (
        <div className="border-b border-line py-2">
          {shown ? (
            <>
              <h3 className="text-sm font-semibold text-tab">{c.placed}</h3>
              <p className="mt-1 text-[13px] text-muted">{open.question ?? c.scenes[open.scene].name}</p>
              <p className="mt-1.5 text-[16px] leading-7">{shown.reading}</p>
              <p className="mt-1 text-[15px] leading-7 text-muted">{c.scenes[open.scene].ask}</p>
            </>
          ) : (
            <button type="button" disabled={state === "busy"} onClick={place} className="flex min-h-12 w-full items-center gap-3 text-left">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[12px] text-muted">{open.question ?? c.scenes[open.scene].name}</span>
                <span className="text-[15px] font-semibold text-tab">{state === "busy" ? t.common.loading : state === "failed" ? t.common.retry : c.place}</span>
              </span>
              <Icon name="chevronRight" size={18} className="shrink-0" />
            </button>
          )}
        </div>
      )}
      <Link href={href("/ask")} className="flex min-h-14 items-center gap-3 py-1">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[12px] text-muted">{c.bridge}</span>
          <span className="text-[15px] font-semibold text-tab">{c.bridgeGo}</span>
        </span>
        <Icon name="chevronRight" size={18} className="shrink-0" />
      </Link>
    </section>
  );
}
