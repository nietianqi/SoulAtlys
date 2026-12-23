"use client";

import Link from "next/link";
import { useState } from "react";
import { KeepPrompt, useKeep } from "@/components/matter/Keep";
import { stars } from "@/i18n/stars";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { DailyCard, TarotMonth } from "@/lib/types";

export function SaveCard({ draw }: { draw: DailyCard }) {
  const { user, ready } = useSession();
  const { href, t, locale } = useI18n();
  const s = stars[locale];
  const month = useApi<TarotMonth>(user ? "/tarot/calendar" : null, locale);
  const [status, setStatus] = useState<"idle" | "busy" | "saved" | "stale" | "failed">("idle");
  const keep = useKeep();
  const saved = status === "saved" || month.data?.days.some(d => d.date === draw.date && d.code === draw.card.code);
  async function save() {
    setStatus("busy");
    try {
      await api("/tarot/calendar/" + draw.date, { method: "PUT", body: { code: draw.card.code } });
      setStatus("saved");
    } catch (e) {
      setStatus(e instanceof ApiError && [404, 409].includes(e.status) ? "stale" : "failed");
    }
  }
  if (!ready) return null;
  // 第一次登录后看牌时问一次；选“都记下”连同今天这张一起收进牌历
  if (user && keep.asked === false && !saved && !month.loading) {
    return <KeepPrompt onChoose={async (on) => {
      if (on) await save();
      await keep.set(on);
    }} />;
  }
  return (
    <section className="flex w-full flex-col gap-2 text-center">
      {!user ? <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/tarot/daily/result")} className="btn-ghost glass">{s.signin}</Link>
        : status === "stale" ? <Link href={href("/tarot/daily")} className="min-h-11 text-tab">{s.changed}</Link>
        : saved ? <Link href={href("/tarot/calendar")} className="btn-ghost glass">{s.saved}</Link>
        : <button disabled={month.loading || status === "busy"} className="btn-ghost glass" onClick={save}>{status === "failed" ? t.common.retry : s.save}</button>}
      <p className="text-xs leading-5 text-muted">{s.private}</p>
    </section>
  );
}
