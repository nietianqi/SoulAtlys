"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { quizResult } from "@/i18n/quizResult";
import { quizShare } from "@/i18n/quizShare";
import { fmt, useI18n } from "@/i18n/provider";
import { useOnLeave } from "@/lib/hooks";
import { shareLink } from "@/lib/share";
import type { QuizResult } from "@/lib/types";

/**
 * 把一种结果分享出去。链接指向这种结果的一般说明，不带分数、答案、昵称和报告网址；
 * 发之前把会发出去的内容原样给用户看。只列最突出的几项，也可以只分享测评本身。
 */
export function ShareResult({ result: r, children }: { result: QuizResult; children?: ReactNode }) {
  const { href, locale } = useI18n();
  const c = quizShare[locale];
  const words = quizResult[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  // 离开后页面还留着，回来时不该还开着
  useOnLeave(() => dialog.current?.close());
  // 改版前做完、还留在标签页里的结果没有 outcome，这时只能分享测评
  const items = (r.readings ?? []).filter((x) => x.outcome && r.top.includes(x.key));
  const [picked, pick] = useState<string | null>(items[0]?.key ?? null);
  const [copied, mark] = useState(false);
  const item = items.find((x) => x.key === picked);
  const text = item
    ? fmt(item.position ? c.scale : c.choice, { quiz: r.title, trait: item.label, name: item.position ?? item.label })
    : fmt(c.plain, { quiz: r.title });
  const url = window.location.origin + href(`/quiz/${r.slug}${item ? `/results/${item.outcome}` : ""}`);
  const option = (key: string | null, name: string) => (
    <button key={key ?? "-"} type="button" role="radio" aria-checked={picked === key} onClick={() => { pick(key); mark(false); }}
      className={`glass min-h-11 rounded-2xl px-4 py-2 text-left text-[14px] leading-5 ${picked === key ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>
      {name}
    </button>
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      mark(true);
    } catch {
      window.prompt(c.copy, `${text} ${url}`);
    }
  }
  return (
    <>
    <button type="button" aria-label={words.share} onClick={() => dialog.current?.showModal()} className="flex size-11 items-center justify-center rounded-full">
      <Icon name="share" size={21} />
    </button>
    <dialog ref={dialog} aria-labelledby="share-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,410px)] rounded-[28px] bg-[var(--bg)] p-5 text-ink backdrop:bg-black/45 backdrop:backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 id="share-title" className="serif text-[19px] font-semibold">{c.title}</h2>
        <button type="button" aria-label={words.close} onClick={() => dialog.current?.close()} className="grid size-11 shrink-0 place-items-center"><Icon name="close" /></button>
      </div>
      <div className="flex flex-col gap-3 pt-1">
        {items.length > 0 && (
          <div role="radiogroup" aria-label={c.pick} className="flex flex-col gap-2">
            <p className="text-[13px] text-muted">{c.pick}</p>
            {items.map((x) => option(x.key, x.position ? `${x.label} · ${x.position}` : x.label))}
            {option(null, c.only)}
          </div>
        )}
        <div className="rounded-2xl bg-[var(--chip-on)] px-4 py-3">
          <p className="text-[12px] text-muted">{c.preview}</p>
          <p className="mt-1 text-[15px] leading-7">{text}</p>
          <p className="text-[13px] leading-5 text-tab [overflow-wrap:anywhere]">{url}</p>
        </div>
        <p className="text-[13px] leading-6 text-muted">{c.promise}</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost glass-strong !px-3 !text-sm" onClick={copy}>
            {copied ? <><Icon name="check" size={16} />{c.copied}</> : c.copy}
          </button>
          <button type="button" className="btn-primary !px-3 !text-sm" onClick={async () => mark(await shareLink(text, url, c.copy))}>{c.share}</button>
        </div>
        {children}
      </div>
    </dialog>
    </>
  );
}
