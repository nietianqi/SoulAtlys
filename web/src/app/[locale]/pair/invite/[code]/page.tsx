"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PairTake } from "@/components/pair/Take";
import { TopBar } from "@/components/shell/TopBar";
import { pairCopy } from "@/i18n/pair";
import { fmt, useI18n } from "@/i18n/provider";
import { scratch, useApi, useBrowserValue } from "@/lib/hooks";
import type { PairInvite } from "@/lib/pair";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

/** 被邀请的人打开的页面。先说清楚对方看得到什么，再决定要不要答 */
export default function PairInvitePage() {
  const { code } = useParams<{ code: string }>();
  const { t, href, locale } = useI18n();
  const { ready, user } = useSession();
  const c = pairCopy[locale];
  const invite = useApi<PairInvite>(ready ? `/pairs/invite/${encodeURIComponent(code)}` : null, locale, String(user?.id));
  const [open, start] = useState(false);
  // 答到一半去登录再回来，直接接着答
  const draft = useBrowserValue(() => scratch.raw("pairDraft." + code) !== null);
  const i = invite.data;
  if (i && !i.own && (open || draft)) return <PairTake code={code} back={href("/")} path={`/pair/invite/${code}`} />;
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={href("/")} />
      <div className="flex flex-col gap-5 px-5">
        {!i && !invite.error && <p className="mt-20 text-center text-muted">{t.common.loading}</p>}
        {invite.error && <>
          <p role="alert" className="mt-16 text-center text-[15px] leading-7">{errorText(t, invite.error)}</p>
          <Link href={href("/pair")} className="btn-ghost glass">{c.title}</Link>
        </>}
        {i?.own && <>
          <p className="mt-10 text-center text-[15px] leading-7">{c.own}</p>
          <Link href={href("/pair")} className="btn-primary">{c.ownGo}</Link>
        </>}
        {i && !i.own && <>
          <header className="mt-4 flex flex-col gap-2 text-center">
            <h2 className="serif text-[24px] font-bold leading-snug [overflow-wrap:anywhere]">{fmt(c.invited, { name: i.name })}</h2>
            <p className="text-[13px] text-tab">{c.relations[i.relation]} · {c.free}</p>
          </header>
          <p className="text-[15px] leading-7">{c.inviteBody}</p>
          <ul className="glass flex flex-col gap-2 rounded-[22px] px-5 py-4 text-[14px] leading-6">
            <li>{c.lastBody}</li>
            <li>{c.steps[2]}</li>
            <li>{c.adult}</li>
          </ul>
          <button type="button" onClick={() => start(true)} className="btn-primary">{c.begin}</button>
          <p className="text-center text-[12px] leading-5 text-soft">{c.note}</p>
        </>}
      </div>
    </main>
  );
}
