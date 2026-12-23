"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import type { SharedCard } from "@/lib/talk";

/** 帖子上附的测评或每日一牌结果。发帖预览也用它（preview），预览时不放跳转链接，免得点走丢了草稿 */
export function ResultCard({ card, preview = false }: { card: SharedCard; preview?: boolean }) {
  const { t, href } = useI18n();
  if (card.kind === "TAROT") {
    return (
      <div className="glass flex flex-col gap-2 rounded-[20px] p-4">
        <span className="text-[12px] text-muted">{t.community.card.tarot}</span>
        <p className="serif text-[18px] font-semibold">
          {card.tarot.card.roman} · {card.tarot.card.name}
          <span className="ml-2 text-[13px] font-normal text-muted">{card.tarot.card.keyword}</span>
        </p>
        <p className="text-[14px] leading-6">{card.tarot.question}</p>
        {!preview && (
          <Link href={href("/tarot/daily")} className="self-start text-[13px] font-semibold text-tab">
            {t.community.card.tryTarot} →
          </Link>
        )}
      </div>
    );
  }
  // 维度测评显示 1–5 的平均分，情境测评显示次数
  const max = Math.max(1, ...card.quiz.counts.map((c) => (c.score == null ? c.count : 5)));
  return (
    <div className="glass flex flex-col gap-2 rounded-[20px] p-4">
      <span className="text-[12px] text-muted">
        {t.community.card.quiz} · {card.quiz.title}
      </span>
      <ul className="grid grid-cols-[fit-content(55%)_1fr_auto] items-center gap-x-2 gap-y-1.5 text-[13px]">
        {card.quiz.counts.map((c) => (
          <li key={c.key} className="contents">
            <span className={card.quiz.top.includes(c.key) ? "font-semibold" : "text-muted"}>{c.label}</span>
            <span className="h-2 rounded-full bg-[var(--line)]">
              <span className="block h-2 rounded-full bg-[var(--tab-active)]" style={{ width: `${((c.score ?? c.count) / max) * 100}%` }} />
            </span>
            <span className="tabular-nums">{c.score?.toFixed(1) ?? c.count}</span>
          </li>
        ))}
      </ul>
      {!preview && (
        <Link href={href(`/quiz/${card.quiz.slug}`)} className="self-start text-[13px] font-semibold text-tab">
          {t.community.card.tryQuiz} →
        </Link>
      )}
    </div>
  );
}
