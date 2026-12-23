"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { portrait } from "@/i18n/portrait";
import { useI18n } from "@/i18n/provider";
import { useApi, useBrowserValue } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { Portrait } from "@/lib/types";

const LATER = "sa.portraitLater";
const WEEK = 7 * 86_400_000;

/** 首页最后一档：没有别的要回看时，提一句画像的下一块。只给做过至少一套的人看，点「先不看」停一周 */
export function PortraitNudge() {
  const { href, locale } = useI18n();
  const { user } = useSession();
  const c = portrait[locale];
  const until = useBrowserValue(() => Number(localStorage.getItem(LATER)) || 0);
  const [now] = useState(() => Date.now());
  const [closed, setClosed] = useState(false);
  const show = !!user && !closed && until !== undefined && until < now;
  const { data } = useApi<Portrait>(show ? "/portrait" : null, locale);
  if (!show || !data?.seen || !data.next) return null;
  return (
    <section className="glass flex items-center gap-2 rounded-[22px] py-2 pl-4 pr-2">
      <Link href={href(`/quiz/${data.next.slug}`)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
        <Icon name="user" size={20} className="shrink-0 text-tab" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[12px] text-muted">{c.missing}</span>
          <span className="text-[15px] font-semibold leading-5">{data.next.title}</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => {
          localStorage.setItem(LATER, String(Date.now() + WEEK));
          setClosed(true);
        }}
        className="min-h-11 shrink-0 px-2 text-[13px] text-muted"
      >
        {c.later}
      </button>
    </section>
  );
}
