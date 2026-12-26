"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { pause } from "@/i18n/pause";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { hitsCrisis } from "@/lib/divination";
import { useApi } from "@/lib/hooks";
import type { PracticeText } from "@/lib/practice";
import { useSession } from "@/lib/session";
import type { JournalSaved } from "@/lib/types";
import { uuid } from "@/lib/uuid";
import { countUse } from "@/lib/visits";

export type Labels = PracticeText["labels"];

/** 按秒走的计时：切到别的标签页时停住，走完时记一次“用过工具”。运行时不让手机自动熄屏 */
export function useClock(total: number) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const ticking = running && elapsed < total;
  const over = elapsed >= total;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => { if (!document.hidden) setElapsed((s) => s + 1); }, 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  useEffect(() => {
    if (!ticking || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined, gone = false;
    navigator.wakeLock.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => undefined);
    return () => { gone = true; void lock?.release(); };
  }, [ticking]);
  useEffect(() => { if (over) countUse(); }, [over]);
  return { elapsed, running: ticking, over, start: () => setRunning(true), stop: () => setRunning(false), reset: () => { setRunning(false); setElapsed(0); } };
}

export function Controls({ clock }: { clock: ReturnType<typeof useClock> }) {
  const { locale } = useI18n();
  const p = pause[locale];
  return (
    <div className="flex flex-col gap-2.5">
      {!clock.over && <button type="button" className="btn-primary" onClick={clock.running ? clock.stop : clock.start}>{clock.running ? p.stop : clock.elapsed ? p.resume : p.begin}</button>}
      {clock.elapsed > 0 && !clock.running && <button type="button" className="btn-ghost glass" onClick={clock.reset}>{p.reset}</button>}
    </div>
  );
}

export const Done = ({ c }: { c: Labels }) => (
  <div role="status" className="flex flex-col items-center gap-1.5 py-6 text-center">
    <span className="grid size-14 place-items-center rounded-full bg-[var(--chip-on)] text-tab"><Icon name="check" size={26} /></span>
    <p className="serif text-[20px] font-semibold">{c.done}</p>
    <p className="text-[15px] leading-7 text-muted">{c.doneLine}</p>
  </div>
);

/** 写完以后：复制、存进心事、清空。写到危险的念头时，求助入口放在最前面 */
export function Keep({ c, name, text, entry, clear }: { c: Labels; name: string; text: string; entry: { fact: string; feeling?: string }; clear: () => void }) {
  const { locale, t, href } = useI18n();
  const { user } = useSession();
  const p = pause[locale];
  const terms = useApi<{ terms: string[] }>("/safety/terms", locale);
  const key = useRef({ text: "", id: "" });
  const [copied, setCopied] = useState("");
  const [state, setState] = useState<"" | "busy" | "failed">("");
  const [saved, setSaved] = useState<{ text: string; crisis: boolean; id: number }>();
  const kept = saved?.text === text && text !== "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      countUse();
    } catch {
      setCopied(""); // 浏览器不让复制时，文字本身可以选中
    }
  }
  async function save() {
    if (state === "busy" || kept) return;
    setState("busy");
    // 内容没变时重试用同一个编号，不会存成两条
    if (key.current.text !== text) key.current = { text, id: uuid() };
    try {
      const result = await api<JournalSaved>("/entries", { method: "POST", locale, body: { clientKey: key.current.id, topic: "EMOTION", sourceKind: "REFLECTION", sourceLabel: name, ...entry } });
      setSaved({ text, crisis: !!result.crisis, id: result.entry.id });
      setState("");
    } catch {
      setState("failed");
    }
  }

  const alert = (kept && saved.crisis) || hitsCrisis(text, terms.data?.terms ?? []);
  return (
    <div className="flex flex-col gap-2.5">
      {alert && <Link href={href("/help")} className="btn-primary"><Icon name="lifebuoy" size={18} />{t.common.help}</Link>}
      <div className="flex flex-wrap gap-2.5">
        <button type="button" disabled={!text} onClick={copy} className="btn-ghost glass grow">{copied && copied === text ? c.copied : c.copy}</button>
        {user && !kept && <button type="button" disabled={!text || state === "busy"} onClick={save} className="btn-primary grow">{state === "busy" ? t.common.loading : p.save}</button>}
        {kept && <Link href={href(`/journal/${saved.id}`)} className="btn-ghost glass grow">{p.saved} ›</Link>}
      </div>
      {state === "failed" && <p role="alert" className="text-[14px] text-danger">{t.common.error}</p>}
      {text && <button type="button" onClick={clear} className="min-h-11 text-[14px] text-muted">{p.clear}</button>}
      <p className="text-[13px] leading-5 text-soft">{p.private}{!user && ` ${c.saveLogin}`}</p>
      <span role="status" className="sr-only">{copied && copied === text ? c.copied : ""}</span>
    </div>
  );
}
