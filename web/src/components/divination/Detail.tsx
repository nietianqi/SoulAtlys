"use client";

import { useI18n } from "@/i18n/provider";

/** 关键词，占卜各页共用 */
export function Keywords({ words }: { words: string[] }) {
  const { t } = useI18n();
  return (
    <ul aria-label={t.divination.card.keywords} className="flex flex-wrap justify-center gap-1.5">
      {words.map((word) => (
        <li key={word} className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[13px] text-muted ring-1 ring-[var(--glass-border)]">
          {word}
        </li>
      ))}
    </ul>
  );
}

/** 一组“小标题 + 一段话”。没有内容的行不显示 */
export function DetailRows({ rows }: { rows: [label: string, body: string | null | undefined][] }) {
  return (
    <dl className="flex w-full flex-col gap-3 text-left">
      {rows.map(
        ([label, body]) =>
          body && (
            <div key={label}>
              <dt className="text-[13px] text-accent">{label}</dt>
              <dd className="mt-0.5 text-[15px] leading-7">{body}</dd>
            </div>
          ),
      )}
    </dl>
  );
}
