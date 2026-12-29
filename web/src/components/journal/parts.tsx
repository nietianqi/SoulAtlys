"use client";

import { fmt, useI18n } from "@/i18n/provider";
import { daysBetween, defaultReminder, fromLocalInput, reminderOk, toLocalInput, tokyoDate, TOPICS, type Topic } from "@/lib/records";
import { addWord } from "@/lib/feelings";
import type { JournalEntry } from "@/lib/types";
import { JournalWords } from "./JournalWords";

/** 编辑区的文字：事实、感受、下一步至少一项非空才能保存，标题和主题可选（PRD F03“记录编辑”） */
export type EntryText = { title: string; topic: Topic | null; fact: string; feeling: string; nextStep: string };

export const emptyText: EntryText = { title: "", topic: null, fact: "", feeling: "", nextStep: "" };

export function textOf(e: JournalEntry): EntryText {
  return { title: e.title ?? "", topic: e.topic, fact: e.fact ?? "", feeling: e.feeling ?? "", nextStep: e.nextStep ?? "" };
}

const FEELING_MAX = 2000;

/** 纯空格不算内容 */
export function hasContent(v: EntryText): boolean {
  return Boolean(v.fact.trim() || v.feeling.trim() || v.nextStep.trim());
}

export function textBody(v: EntryText) {
  return { title: v.title, topic: v.topic, fact: v.fact, feeling: v.feeling, nextStep: v.nextStep };
}

/** 列表和首页用的标题：有标题用标题，否则取第一段内容 */
export function headline(e: JournalEntry, fallback: string): string {
  const first = e.title ?? e.fact ?? e.feeling ?? e.nextStep;
  if (!first) return fallback;
  return first.length > 40 ? `${first.slice(0, 40)}…` : first;
}

/** 设备当地时间显示（提醒按触发时刻保存，换时区只换算显示） */
export function formatLocal(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function EntryFields({ value, onChange }: { value: EntryText; onChange: (v: EntryText) => void }) {
  const { t } = useI18n();
  const set = (patch: Partial<EntryText>) => onChange({ ...value, ...patch });
  const area = "field resize-none rounded-[20px] text-[16px] leading-7";
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[14px] font-semibold">{t.journal.topic}</legend>
        <div className="flex flex-wrap gap-1.5">
          {[...TOPICS, null].map((code) => {
            const on = value.topic === code;
            return (
              <button
                key={code ?? "none"}
                type="button"
                aria-pressed={on}
                onClick={() => set({ topic: code })}
                className={`glass min-h-10 rounded-full px-3.5 text-[13px] ${on ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : "text-muted"}`}
              >
                {code ? t.directions[code] : t.journal.topicNone}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-semibold">{t.journal.fact}</span>
        <textarea value={value.fact} onChange={(e) => set({ fact: e.target.value })} maxLength={2000} rows={3} placeholder={t.journal.factPlaceholder} className={area} />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-semibold">{t.journal.feeling}</span>
        <textarea
          value={value.feeling}
          onChange={(e) => set({ feeling: e.target.value })}
          maxLength={FEELING_MAX}
          rows={4}
          placeholder={t.journal.feelingPlaceholder}
          className={area}
        />
      </label>
      <JournalWords feeling={value.feeling} onPick={(word) => set({ feeling: addWord(value.feeling, word, t.journal.wordSep, FEELING_MAX) })} />
      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-semibold">{t.journal.nextStep}</span>
        <textarea
          value={value.nextStep}
          onChange={(e) => set({ nextStep: e.target.value })}
          maxLength={500}
          rows={2}
          placeholder={t.journal.nextStepPlaceholder}
          className={area}
        />
        <span className="text-[12px] leading-5 text-soft">{t.journal.stepHint}</span>
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-semibold">{t.journal.titleLabel}</span>
        <input value={value.title} onChange={(e) => set({ title: e.target.value })} maxLength={60} placeholder={t.journal.titlePlaceholder} className="field rounded-full text-[16px]" />
      </label>
    </div>
  );
}

/** 回顾提醒：默认关闭；打开后默认 3 天后的同一当地时间，可另选邮件 */
export type Reminder = { on: boolean; at: string; mail: boolean };

export const reminderOff: Reminder = { on: false, at: "", mail: false };

/** 提交给服务端的提醒字段；时间无效时返回 null */
export function reminderBody(r: Reminder): { remindAt: string | null; remindMail: boolean } | null {
  if (!r.on) return { remindAt: null, remindMail: false };
  const at = fromLocalInput(r.at);
  if (!at || !reminderOk(at, new Date())) return null;
  return { remindAt: at.toISOString(), remindMail: r.mail };
}

export function ReminderField({ value, onChange, label }: { value: Reminder; onChange: (r: Reminder) => void; label?: string }) {
  const { t } = useI18n();
  const toggle = (on: boolean) => onChange(on ? { on, at: value.at || toLocalInput(defaultReminder(new Date())), mail: value.mail } : { ...value, on });
  const at = fromLocalInput(value.at);
  const bad = value.on && (!at || !reminderOk(at, new Date()));
  return (
    <div className="glass flex flex-col gap-3 rounded-[20px] px-4 py-3">
      <label className="flex min-h-10 items-center gap-3">
        <input type="checkbox" checked={value.on} onChange={(e) => toggle(e.target.checked)} className="size-5 accent-[var(--tab-active)]" />
        <span className="flex-1 text-[15px]">{label ?? t.journal.remind}</span>
      </label>
      {value.on && (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">{t.journal.remindAt}</span>
            <input
              type="datetime-local"
              value={value.at}
              onChange={(e) => onChange({ ...value, at: e.target.value })}
              aria-invalid={bad}
              className="field rounded-full text-[16px]"
            />
          </label>
          {bad && (
            <p role="alert" className="text-[13px] text-danger">
              {t.errors.REMIND_INVALID}
            </p>
          )}
          <label className="flex min-h-10 items-center gap-3">
            <input type="checkbox" checked={value.mail} onChange={(e) => onChange({ ...value, mail: e.target.checked })} className="size-5 accent-[var(--tab-active)]" />
            <span className="text-[14px]">{t.journal.remindMail}</span>
          </label>
          <p className="text-[12px] leading-5 text-soft">{t.journal.remindHint}</p>
        </>
      )}
    </div>
  );
}

/** 五个自述状态按钮（情绪日历、首页“今天的状态”共用），再点一次已选的不会取消，删除在日历里做 */
export function MoodButtons({ value, onPick, disabled }: { value: number | null; onPick: (mood: number) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {t.mood.levels.map((label, i) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          aria-pressed={value === i}
          onClick={() => onPick(i)}
          className={`glass flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-0 text-[12px] leading-4 break-keep ${value === i ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : "text-muted"}`}
        >
          <MoodDot level={i} />
          {label}
        </button>
      ))}
    </div>
  );
}

/** 状态标记：同一色相按档位加深，配合文字使用，不单靠颜色区分 */
export function MoodDot({ level, size = 10 }: { level: number; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full bg-[var(--tab-active)]"
      style={{ width: size, height: size, opacity: 0.25 + level * 0.1875 }}
    />
  );
}

export function SavedLine({ entry }: { entry: JournalEntry }) {
  const { t, locale } = useI18n();
  return <span className="text-[12px] text-soft">{fmt(t.journal.saved, { time: formatLocal(entry.updatedAt, locale) })}</span>;
}

/** “N 天前写下”：按东京日期算这一步写下了几天 */
export function useAgo() {
  const { t } = useI18n();
  return (iso: string | null) => {
    if (!iso) return "";
    const n = daysBetween(tokyoDate(new Date(iso)), tokyoDate());
    return n <= 0 ? t.journal.savedToday : n === 1 ? t.journal.savedYesterday : fmt(t.journal.savedAgo, { n });
  };
}
