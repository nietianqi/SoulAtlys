"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Arrow, Icon } from "@/components/icons";
import { afterPractice } from "@/i18n/afterPractice";
import { pause } from "@/i18n/pause";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { hitsCrisis } from "@/lib/divination";
import { scratch, useApi } from "@/lib/hooks";
import { FEELINGS, type PracticeText, type Tally } from "@/lib/practice";
import { useSession } from "@/lib/session";
import type { JournalSaved } from "@/lib/types";
import { uuid } from "@/lib/uuid";
import { countUse } from "@/lib/visits";

export type Labels = PracticeText["labels"];

/** 按秒走的计时：切到别的标签页时停住，走完时记一次“用过工具”。运行时不让手机自动熄屏 */
export function useClock(total: number, trackCompletion = true) {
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
  useEffect(() => { if (over && trackCompletion) countUse(); }, [over, trackCompletion]);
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
  <>
    <div role="status" className="flex flex-col items-center gap-1.5 py-4 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-[var(--chip-on)] text-tab"><Icon name="check" size={26} /></span>
      <p className="serif text-[20px] font-semibold">{c.done}</p>
      <p className="text-[15px] leading-7 text-muted">{c.doneLine}</p>
    </div>
    <After />
  </>
);

/** 问一句现在的感觉，按回答给下一步。登录时记到自己的账号，只记选了哪一项；没登录的只看到回应，不保存 */
export function After() {
  const { locale, href, t } = useI18n();
  const { user } = useSession();
  const c = afterPractice[locale];
  const practice = usePathname().split("/").at(-1)!;
  const [clientKey] = useState(uuid);
  const [picked, pick] = useState<number>();
  const [kept, keep] = useState<Tally | "busy" | "failed">();

  async function choose(i: number) {
    pick(i);
    if (!user) return;
    keep("busy");
    try {
      keep(await api<Tally>("/practice", { method: "POST", locale, body: { clientKey, practice, feeling: FEELINGS[i] } }));
    } catch {
      keep("failed");
    }
  }

  const link = "btn-ghost glass grow !text-[15px]";
  return (
    <section aria-labelledby="after" className="flex flex-col gap-3 rounded-[22px] bg-[var(--chip-on)] p-4">
      <h2 id="after" className="text-center text-[16px] font-semibold leading-6 [&:lang(ko)]:break-keep">{c.ask}</h2>
      {user && <p className="text-[13px] leading-5 text-muted [&:lang(ko)]:break-keep">{c.recordNotice}</p>}
      <div role="group" aria-labelledby="after" className="grid grid-cols-3 gap-2">
        {c.options.map((label, i) => (
          <button key={label} type="button" aria-pressed={picked === i} disabled={kept === "busy"} onClick={() => choose(i)}
            className="glass min-h-12 rounded-2xl px-1.5 text-[14px] leading-5 aria-pressed:font-semibold aria-pressed:text-tab aria-pressed:ring-2 aria-pressed:ring-[var(--tab-active)] [&:lang(ko)]:break-keep">{label}</button>
        ))}
      </div>
      <div role="status" className="flex flex-col gap-2 empty:hidden [&:lang(ko)]:break-keep">
        {picked !== undefined && <p className="px-1 text-[15px] leading-7">{c.replies[picked]}</p>}
        {picked !== undefined && picked !== 2 && !user && <p className="px-1 text-[13px] leading-6 text-muted">{c.guest} <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/practice/${practice}`)} className="text-tab underline underline-offset-4">{t.login.submit}</Link></p>}
        {kept === "failed" && <p className="px-1 text-[14px] text-danger">{t.common.error}</p>}
        {typeof kept === "object" && <p className="px-1 text-[13px] leading-6 text-muted">{c.saved}{picked !== 2 && kept.better > 0 && ` ${fmt(c.savedTimes, { n: kept.times, m: kept.better })}`}</p>}
      </div>
      {picked === 1 && <Link href={href("/practice")} className={link}>{c.others}</Link>}
      {picked === 2 && (
        <div className="flex flex-wrap gap-2">
          <Link href={href("/help")} className={link}><Icon name="lifebuoy" size={18} />{t.common.help}</Link>
          <Link href={href("/someone-to-talk-to")} className={link}>{c.talk}</Link>
        </div>
      )}
    </section>
  );
}

/** 写完以后：复制、存进心事、清空。写到危险的念头时，求助入口放在最前面。after 为 false 时不问练习后的感觉 */
export function Keep({ c, name, text, entry, clear, after = true }: { c: Labels; name: string; text: string; entry: { fact: string; feeling?: string }; clear: () => void; after?: boolean }) {
  const { locale, t, href } = useI18n();
  const { user } = useSession();
  const p = pause[locale];
  const terms = useApi<{ terms: string[] }>("/safety/terms", locale);
  const key = useRef({ text: "", id: "" });
  const [copied, setCopied] = useState("");
  const [state, setState] = useState<"" | "busy" | "failed">("");
  const [saved, setSaved] = useState<{ text: string; crisis: boolean; id: number }>();
  const kept = saved?.text === text && text !== "";
  const [round, setRound] = useState({ n: 0, submitted: "" });
  const ask = () => setRound((r) => r.submitted === text ? r : { n: r.n + 1, submitted: text });

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      ask();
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
      ask();
      setState("");
    } catch {
      setState("failed");
    }
  }

  const alert = (kept && saved.crisis) || hitsCrisis(text, terms.data?.terms ?? []);
  return (
    <div className="flex flex-col gap-2.5">
      {alert && <Link href={href("/help")} className="btn-primary"><Icon name="lifebuoy" size={18} />{t.common.help}</Link>}
      {after && text && !alert && round.submitted !== text && (
        <button type="button" className="btn-primary" disabled={state === "busy"} onClick={() => { ask(); countUse(); }}>
          {c.finish}
        </button>
      )}
      {text && <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={copy} className="btn-ghost glass grow">{copied && copied === text ? c.copied : c.copy}</button>
        {user && !kept && <button type="button" disabled={!text || state === "busy"} onClick={save} className="btn-ghost glass grow">{state === "busy" ? t.common.loading : p.save}</button>}
        {kept && <Link href={href(`/journal/${saved.id}`)} className="btn-ghost glass grow">{p.saved}<Arrow /></Link>}
      </div>}
      {state === "failed" && <p role="alert" className="text-[14px] text-danger">{t.common.error}</p>}
      {after && round.submitted && <div hidden={!text || round.submitted !== text || alert}><After key={round.n} /></div>}
      {text && <button type="button" disabled={state === "busy"} onClick={() => { clear(); setState(""); setCopied(""); setSaved(undefined); key.current = { text: "", id: "" }; setRound({ n: round.n + 1, submitted: "" }); }} className="min-h-11 text-[14px] text-muted">{p.clear}</button>}
      <p className="text-[13px] leading-5 text-soft">{p.private}{!user && ` ${c.saveLogin}`}</p>
      <span role="status" className="sr-only">{copied && copied === text ? c.copied : ""}</span>
    </div>
  );
}
