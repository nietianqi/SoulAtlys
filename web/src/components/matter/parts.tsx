"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { FlipCard } from "@/components/divination/fx/FlipCard";
import { Halo } from "@/components/divination/fx/Halo";
import { Icon } from "@/components/icons";
import { TarotCardBack, TarotCardFace } from "@/components/tarot/TarotCardFace";
import { fmt, useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { ASK_DAYS, dayLabel, OUTCOMES, type MatterBrief, type MatterDraw, type Outcome, type Scene } from "@/lib/matter";

/** 牌面、放到这件事上的解读、一个问题和一小步 */
export function MatterReading({ draw, scene, live }: { draw: MatterDraw; scene: Scene; live: boolean }) {
  const { locale } = useI18n();
  const c = scenes[locale];
  const { card, reading, question } = draw.reading;
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="relative isolate mt-2">
        <Halo className="!w-[250px]" />
        <FlipCard open live={live} delay={0.45} front={<TarotCardFace card={card} width={150} />} back={<TarotCardBack width={150} />} />
      </div>
      <div className="text-center">
        <h2 className="serif text-[26px] font-bold leading-tight">{card.name}</h2>
        <p className="mt-1 text-[13px] text-muted">{card.keyword}</p>
        <p className="serif mt-2 text-[17px] font-semibold leading-7">{card.meaning}</p>
      </div>
      <section className="glass-strong w-full rounded-[24px] px-5 py-4">
        <h3 className="text-sm font-semibold text-tab">{c.onMatter} · {c.scenes[scene].name}</h3>
        <p className="mt-1.5 text-[16px] leading-7">{reading}</p>
      </section>
      <section className="glass flex w-full flex-col gap-3 rounded-[24px] px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-tab">{c.think}</h3>
          <p className="mt-1.5 text-[16px] leading-7">{c.scenes[scene].ask}</p>
          <p className="mt-1 text-[15px] leading-7 text-muted">{question}</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-tab">{c.step}</h3>
          <p className="mt-1.5 text-[16px] leading-7">{c.scenes[scene].step}</p>
        </div>
      </section>
    </div>
  );
}

/** 约几天后回来看看。点日期就算约好；邮件要自己勾选 */
export function AskBack({ busy, initial, skip, children, onPick }: {
  busy: boolean;
  /** 上次的选择，默认不发邮件 */
  initial?: boolean;
  /** 不约的按钮写什么，默认“只记下，不提醒”；null 表示不要这个按钮 */
  skip?: string | null;
  children?: ReactNode;
  onPick: (askIn: number | null, mail: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const c = scenes[locale];
  const [mail, setMail] = useState(initial ?? false);
  return (
    <section aria-labelledby="ask-back" className="glass-strong flex w-full flex-col gap-3 rounded-[24px] px-5 py-4">
      <div>
        <h2 id="ask-back" className="serif text-[18px] font-semibold">{c.back}</h2>
        <p className="mt-1 text-[13px] leading-6 text-muted">{c.backHint}</p>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} className="size-5 accent-[var(--tab-active)]" />
        <span className="text-[14px]">{t.journal.remindMail}</span>
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        {ASK_DAYS.map((n) => (
          <button key={n} type="button" disabled={busy} onClick={() => onPick(n, mail)} className="btn-primary !px-3 !text-base">
            {fmt(c.days, { n })}
          </button>
        ))}
      </div>
      {skip !== null && (
        <button type="button" disabled={busy} onClick={() => onPick(null, false)} className="min-h-11 text-[14px] text-muted">
          {skip ?? c.justKeep}
        </button>
      )}
      {children}
      <p className="text-[12px] leading-5 text-soft">{c.mailHint}</p>
    </section>
  );
}

const icons = { BETTER: "sparkle", SAME: "more", HARDER: "cloud", OVER: "check" } as const;

/** 那件事后来怎么样了：点一个结果，可以补一句，也可以再约一次 */
export function FollowUp({ mail: initial, withNote = true, busy, onSubmit }: {
  /** 上次有没有选邮件 */
  mail: boolean;
  withNote?: boolean;
  busy: boolean;
  onSubmit: (body: { outcome: Outcome; note: string; askIn: number | null; mail: boolean }) => void;
}) {
  const { t, locale } = useI18n();
  const c = scenes[locale];
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [askIn, setAskIn] = useState<number | null>(null);
  const [mail, setMail] = useState(initial);
  return (
    <section aria-labelledby="follow" className="glass-strong flex w-full flex-col gap-3 rounded-[24px] px-5 py-4 ring-1 ring-[var(--tab-active)]">
      <h2 id="follow" className="serif text-[19px] font-semibold">{c.follow}</h2>
      <div role="group" aria-labelledby="follow" className="grid grid-cols-2 gap-2">
        {OUTCOMES.map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            aria-pressed={outcome === key}
            onClick={() => setOutcome(key)}
            className={`glass flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 text-[15px] ${outcome === key ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}
          >
            <Icon name={icons[key]} size={17} className="shrink-0 text-accent" />
            {c.outcomes[key]}
          </button>
        ))}
      </div>
      {outcome && (
        <>
          {withNote && <label className="flex flex-col gap-2">
            <span className="text-[14px]">{c.note}</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} className="field resize-none rounded-[20px] text-[16px] leading-7" />
          </label>}
          {outcome !== "OVER" && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[14px]">{c.again}</legend>
              <div className="flex flex-wrap gap-2">
                {[...ASK_DAYS, null].map((n) => (
                  <button
                    key={n ?? "none"}
                    type="button"
                    aria-pressed={askIn === n}
                    onClick={() => setAskIn(n)}
                    className={`glass min-h-11 rounded-full px-4 text-[14px] ${askIn === n ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : "text-muted"}`}
                  >
                    {n === null ? c.noAgain : fmt(c.days, { n })}
                  </button>
                ))}
              </div>
              {askIn !== null && (
                <label className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} className="size-5 accent-[var(--tab-active)]" />
                  <span className="text-[14px]">{t.journal.remindMail}</span>
                </label>
              )}
            </fieldset>
          )}
          <button type="button" disabled={busy} className="btn-primary" onClick={() => onSubmit({ outcome, note, askIn: outcome === "OVER" ? null : askIn, mail: askIn !== null && mail })}>
            {busy ? t.common.loading : c.submit}
          </button>
        </>
      )}
    </section>
  );
}

/** 问过的事，一行一件 */
export function MatterRow({ matter }: { matter: MatterBrief }) {
  const { href, locale } = useI18n();
  const c = scenes[locale];
  const state = matter.status === "DONE" ? c.over : matter.askOn ? fmt(c.waiting, { date: dayLabel(matter.askOn, locale) }) : matter.outcome ? c.outcomes[matter.outcome] : null;
  return (
    <Link href={href(`/ask/${matter.id}`)} className="glass flex min-h-16 items-center gap-3 rounded-[20px] px-4 py-3">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-semibold">{matter.question ?? c.untitled}</span>
        <span className="text-[12px] leading-5 text-muted">
          {[c.scenes[matter.scene].name, dayLabel(matter.date, locale), state].filter(Boolean).join(" · ")}
        </span>
      </span>
      <Icon name="chevronRight" size={18} className="shrink-0 text-soft" />
    </Link>
  );
}
