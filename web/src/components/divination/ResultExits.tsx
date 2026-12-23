"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { fmt, useI18n } from "@/i18n/provider";
import { scratch } from "@/lib/hooks";
import { features } from "@/lib/stage";
import type { JournalSource, QuizRecommendation } from "@/lib/types";

/** “做一个相关测评”。没有开放的测评时不显示 */
export function RelatedQuiz({ recommendation }: { recommendation: QuizRecommendation | null }) {
  const { t, href } = useI18n();
  if (!recommendation) return null;
  return (
    <Link href={href(`/quiz/${recommendation.slug}`)} className="glass flex w-full items-center gap-3 rounded-[20px] px-5 py-3">
      <span className="flex flex-1 flex-col">
        <span className="text-[12px] text-muted">{t.divination.related}</span>
        <span className="text-[15px] font-semibold">
          {recommendation.title} · {fmt(t.common.questions, { n: recommendation.questionCount })} · {t.common.free}
        </span>
        {recommendation.note && <span className="mt-0.5 text-[12px] leading-5 text-soft">{recommendation.note}</span>}
      </span>
      <Icon name="chevronRight" size={18} />
    </Link>
  );
}

type Secondary = { label: string; icon: IconName; onClick: () => void };

/**
 * 占卜结果页的统一出口（PRD“占卜的共同规则”）：相关测评、写进心事、分享到社区（M3 起）和紧急帮助。
 * 不放倾诉和咨询的购买按钮。结果默认不保存，用户点“写进心事”才存为私人记录；塔罗牌阵会存进占卜档案。
 */
export function ResultExits({
  recommendation,
  journal,
  secondary,
  note,
}: {
  recommendation: QuizRecommendation | null;
  journal: { kind: JournalSource; label: string; prompt: string };
  secondary?: Secondary;
  /** 结果已经存在账号里的玩法（塔罗牌阵）换一句说明 */
  note?: string;
}) {
  const { t, href } = useI18n();
  const write = (
    <Link
      href={href("/journal/new")}
      onClick={() => scratch.set("journalSource", journal)}
      className="btn-primary grow-[1.4] whitespace-nowrap !px-4 !text-base"
    >
      <Icon name="pen" size={18} />
      {t.divination.writeDown}
    </Link>
  );

  return (
    <div className="flex w-full flex-col gap-3">
      <RelatedQuiz recommendation={recommendation} />
      {secondary ? (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={secondary.onClick} className="btn-ghost glass grow whitespace-nowrap !px-4">
            <Icon name={secondary.icon} size={18} />
            {secondary.label}
          </button>
          {write}
        </div>
      ) : (
        write
      )}
      <div className="flex items-center justify-center gap-6 text-[14px]">
        {features.community && (
          <Link href={href("/community/new")} onClick={() => scratch.remove("communityCard")} className="min-h-11 content-center text-muted">
            {t.result.share}
          </Link>
        )}
        <Link href={href("/help")} className="min-h-11 content-center text-danger">
          {t.common.help}
        </Link>
      </div>
      <p className="text-center text-[12px] leading-5 text-soft">{note ?? t.divination.resultNote}</p>
    </div>
  );
}
