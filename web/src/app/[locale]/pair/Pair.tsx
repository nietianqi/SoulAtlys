"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { pairCopy } from "@/i18n/pair";
import { useI18n } from "@/i18n/provider";
import { useDayApi } from "@/lib/dayApi";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { RELATIONS, type PairBrief, type Relation } from "@/lib/pair";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

/** 双人关系测评的入口：选关系、开始作答，下面是参加过的。initial 是服务端看到的能不能做，后端没有回应时为 null */
export function Pair({ initial }: { initial: boolean | null }) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const c = pairCopy[locale];
  const [relation, pick] = useState<Relation>("PARTNER");
  const status = useApi<{ open: boolean }>("/pairs/open", locale);
  const open = status.data?.open ?? initial;
  const mine = useDayApi<PairBrief[]>(user ? "/pairs" : null, locale);
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={c.title} backHref={href("/explore#assess")} />
      <div className="flex flex-col gap-5 px-4">
        <header className="flex flex-col gap-2 px-1">
          <p className="text-[13px] font-semibold text-tab">{c.tag} · {t.common.free}</p>
          <p className="text-[15px] leading-7">{c.lead}</p>
        </header>
        <section aria-labelledby="how" className="glass rounded-[24px] px-5 py-4">
          <h2 id="how" className="text-[15px] font-semibold">{c.how}</h2>
          <ol className="mt-2 flex flex-col gap-2 text-[14px] leading-6">
            {c.steps.map((s, i) => <li key={s} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--chip-on)] text-xs text-tab">{i + 1}</span>{s}</li>)}
          </ol>
        </section>
        {open === null && (status.error ? <Notice tone="danger">{errorText(t, status.error)}</Notice> : <p className="text-center text-muted">{t.common.loading}</p>)}
        {open === false && <Notice>{t.errors.QUIZ_NOT_FOUND}</Notice>}
        {open && <><div className="flex flex-col gap-2.5">
          <h2 id="relation" className="px-1 text-[15px] font-semibold">{c.relation}</h2>
          <div role="radiogroup" aria-labelledby="relation" className="grid grid-cols-4 gap-2">
            {RELATIONS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={relation === r} onClick={() => pick(r)}
                className={`glass min-h-12 rounded-full px-1 text-[14px] ${relation === r ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>{c.relations[r]}</button>
            ))}
          </div>
        </div>
        <Link href={href("/pair/take")} onClick={() => scratch.set("pairRelation", relation)} className="btn-primary">{c.start}</Link></>}
        <p className="px-1 text-[12px] leading-5 text-soft">{c.adult} {c.note}</p>
        {!!mine.data?.length && <section aria-labelledby="mine" className="flex flex-col gap-2.5">
          <h2 id="mine" className="serif px-1 text-lg font-semibold">{c.mine}</h2>
          {mine.data.map((p) => (
            <Link key={p.id} href={href(`/pair/${p.id}`)} className="glass flex min-h-[72px] items-center gap-3 rounded-[22px] px-4 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="truncate text-[16px]">{p.theirName ?? c.waiting}</b>
                <span className="text-[13px] text-muted">{c.relations[p.relation]} · {formatDate(p.createdAt, locale)}</span>
              </span>
              <span className={`shrink-0 text-[13px] ${p.state === "MINE" || p.state === "READY" ? "font-semibold text-tab" : "text-soft"}`}>{c.states[p.state]}</span>
              <Icon name="chevronRight" size={18} className="shrink-0" />
            </Link>
          ))}
        </section>}
      </div>
    </main>
  );
}
