"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { loveCopy } from "@/i18n/love";
import { useI18n } from "@/i18n/provider";
import { scratch } from "@/lib/hooks";
import { ASK_QUESTION, type Scene } from "@/lib/matter";
import { SPREAD_QUESTION, spreadPath } from "@/lib/spread";
import { features } from "@/lib/stage";

/** 带着这个情境去抽牌。问题只放在这次浏览里，到了那一页还能改 */
export function LoveActions({ question, scene, spread }: { question: string; scene: Scene; spread: string }) {
  const { href, locale } = useI18n();
  const c = loveCopy[locale];
  const link = "btn-ghost glass grow !px-4 !text-[15px]";
  return (
    <div className="flex flex-wrap gap-2">
      <Link href={href(`/ask?scene=${scene}`)} onClick={() => scratch.set(ASK_QUESTION, question)} className={link}>
        <Icon name="sparkle" size={18} />{c.ask}
      </Link>
      {features.membership && (
        <Link href={href(spreadPath(spread))} onClick={() => scratch.set(SPREAD_QUESTION, question)} className={link}>
          <Icon name="cards" size={18} />{c.spread}
        </Link>
      )}
    </div>
  );
}
