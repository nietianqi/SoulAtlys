"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { PendingCard } from "@/components/journal/HomeCards";
import { PortraitNudge } from "@/components/quiz/PortraitNudge";
import { TarotCardBack, TarotCardFace } from "@/components/tarot/TarotCardFace";
import { fmt, useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { aftertalk } from "@/i18n/aftertalk";
import { api } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import { formatDate, useApi, useBrowserValue } from "@/lib/hooks";
import type { LookBackItem } from "@/lib/matter";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import type { TalkDue } from "@/lib/talk";
import type { DailyCard } from "@/lib/types";

/** 首页首屏的两个入口：今天的牌、问一件事 */
export function Entrances() {
  const { href, locale } = useI18n();
  const c = scenes[locale];
  const daily = useDayApi<DailyCard>("/tarot/daily", locale).data;
  // 很窄的手机上不放牌面，把宽度留给文字
  const box = "glass-strong flex min-h-[104px] items-center gap-3 rounded-[24px] p-3 max-[359px]:min-h-[84px] max-[359px]:[&>span:first-child]:hidden";
  return (
    <div className="grid grid-cols-2 gap-3">
      <Link href={href(daily ? "/tarot/daily/result" : "/tarot/daily")} className={box}>
        <span aria-hidden="true" className="shrink-0 [&_img]:drop-shadow-none">{daily ? <TarotCardFace card={daily.card} width={46} /> : <TarotCardBack width={46} />}</span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="serif text-[16px] font-bold leading-tight min-[390px]:text-[17px]">{c.today}</span>
          <span className="text-[12px] leading-[1.45] text-muted">{daily ? c.seeToday : c.todaySub}</span>
        </span>
      </Link>
      <Link href={href("/ask")} className={box}>
        <span aria-hidden="true" className="grid h-[74px] w-[46px] shrink-0 place-items-center rounded-[10px] border border-[#dabb7b] bg-[radial-gradient(ellipse,#505b9a,#131936)] text-amber-100">
          <Icon name="chat" size={22} />
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="serif text-[16px] font-bold leading-tight min-[390px]:text-[17px]">{c.title}</span>
          <span className="text-[12px] leading-[1.45] text-muted">{c.sub}</span>
        </span>
      </Link>
    </div>
  );
}

/** 首页一次只问一件：约好的事最先（问过的事、谈过的会谈），其次是昨天的牌，再是心事里没试的下一步，都没有时才提画像的下一块 */
export function LookBack() {
  const { t, href, locale } = useI18n();
  const c = scenes[locale];
  const { user } = useSession();
  const back = useDayApi<LookBackItem>("/readings/back", locale);
  const talk = useApi<TalkDue | undefined>(user && features.services ? "/talk/followups/due" : null, locale);
  // 和心事共用“隐藏内容”的设置，旁边有人时不露出写下的话
  const hidden = useBrowserValue(() => localStorage.getItem("sa.hidePending")) === "1";
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [thanks, setThanks] = useState<string | null>(null);
  if (back.loading && !back.data) return null;
  const { matter, yesterday } = back.data ?? { matter: null, yesterday: null };

  if (matter) {
    return (
      <Link href={href(`/ask/${matter.id}`)} className="glass-strong flex min-h-16 items-center gap-3 rounded-[22px] px-4 py-3 ring-1 ring-[var(--tab-active)]">
        <Icon name="chat" size={22} className="shrink-0 text-tab" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-semibold leading-6">{c.follow}</span>
          <span className="truncate text-[12px] text-muted">{hidden ? c.scenes[matter.scene].name : (matter.question ?? c.scenes[matter.scene].name)}</span>
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-tab">{c.tell}</span>
      </Link>
    );
  }
  if (talk.loading && !talk.data) return null;
  if (talk.data) {
    return (
      <Link href={href(`/talk/bookings/${talk.data.code}`)} className="glass-strong flex min-h-16 items-center gap-3 rounded-[22px] px-4 py-3 ring-1 ring-[var(--tab-active)]">
        <Icon name="heart" size={22} className="shrink-0 text-tab" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-semibold leading-6">{c.follow}</span>
          {!hidden && <span className="truncate text-[12px] text-muted">{fmt(aftertalk[locale].session, { date: formatDate(talk.data.startsAt, locale) })}</span>}
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-tab">{c.tell}</span>
      </Link>
    );
  }
  if (!yesterday) return <PendingCard empty={<PortraitNudge />} />;
  if (thanks === yesterday.date) return <p role="status" className="glass rounded-[22px] px-4 py-3 text-center text-[14px] text-muted">{c.echoThanks}</p>;

  const answer = async (echo: boolean) => {
    setBusy(true);
    setFailed(false);
    try {
      await api("/readings/echo", { method: "POST", body: { date: yesterday.date, echo } });
      setThanks(yesterday.date);
    } catch {
      setFailed(true);
      back.reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-labelledby="home-echo" className="glass-strong flex flex-col gap-2.5 rounded-[22px] px-4 py-3">
      <h2 id="home-echo" className="text-[15px] font-semibold leading-6">{fmt(c.echo, { card: yesterday.card.name })}</h2>
      <div className="flex gap-2">
        {[true, false].map((echo) => (
          <button key={String(echo)} type="button" disabled={busy} onClick={() => answer(echo)} className="glass min-h-11 flex-1 rounded-full px-3 text-[14px]">
            {echo ? c.echoYes : c.echoNo}
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="text-[13px] text-danger">{t.common.error}</p>}
    </section>
  );
}
