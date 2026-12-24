"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { care } from "@/i18n/care";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { portrait } from "@/i18n/portrait";
import { scenes } from "@/i18n/scenes";
import { scratch, useFormRound } from "@/lib/hooks";
import { ASK_DAYS } from "@/lib/matter";
import { useSession } from "@/lib/session";
import type { JournalSaved } from "@/lib/types";
import { uuid } from "@/lib/uuid";

type Props = {
  area?: string | null;
  tip?: string;
  quick?: boolean;
  /** 写着就先收起来，用这句话做标题 */
  label?: string;
  /** 这个行动来自哪套测评，记在心事里，之后看得出出处 */
  quiz?: string;
  /** 登录后回到哪一页接着存 */
  back?: string;
};

export function SmallStep(props: Props) {
  const { user } = useSession();
  const [round, done] = useFormRound();
  return <Editor key={`${user?.id ?? "guest"}-${round}`} onSaved={done} {...props} />;
}

function Editor({ area, tip, quick, label, quiz, back, onSaved }: Props & { onSaved: () => void }) {
  const { user } = useSession();
  const { t, href, locale } = useI18n();
  const c = care[locale];
  const router = useRouter();
  const initial = tip ?? (area === "LOVE" || area === "PEOPLE" || area === "JAPAN_LIFE" ? c[area] : c.general);
  const [step, setStep] = useState(initial);
  // 保存时才生成：渲染时用随机数会让 Next.js 中断预先输出，测评介绍页后半页就不在网页里了
  const clientKey = useRef<string>(null);
  // 默认不约。约了就在那天发站内提醒，邮件要另外勾选
  const [days, setDays] = useState<number | null>(null);
  const [mail, setMail] = useState(false);
  const [status, setStatus] = useState<"ready" | "busy" | "failed" | "crisis">("ready");

  async function save() {
    if (!user || !step.trim() || status === "busy") return;
    setStatus("busy");
    try {
      // 只发送这个行动和测评的名字，重试沿用同一个幂等键。
      const saved = await api<JournalSaved>("/entries", {
        method: "POST", body: {
          clientKey: (clientKey.current ??= uuid()), nextStep: step.trim(),
          ...(quiz ? { sourceKind: "QUIZ", sourceLabel: quiz } : {}),
          remindAt: days === null ? null : new Date(Date.now() + days * 86_400_000).toISOString(),
          remindMail: days !== null && mail,
        },
      });
      onSaved();
      if (saved.crisis) setStatus("crisis");
      else router.push(href(`/journal/${saved.entry.id}`));
    } catch { setStatus("failed"); }
  }

  return (
    <details className="glass-strong rounded-[22px] px-4 py-2" open={!quick && !label}>
      <summary className="min-h-11 cursor-pointer content-center text-[15px] font-semibold text-tab">{label ?? (quick ? c.quick : c.action)}</summary>
      <div className="flex flex-col gap-3 pb-2">
        <textarea className="field" rows={3} aria-label={c.action} maxLength={500} value={step}
          disabled={status !== "ready"} onChange={e => setStep(e.target.value)} />
        <p className="text-[13px] leading-6 text-muted">{user ? (quiz ? portrait[locale].stepNote : c.privateNote) : c.guest}</p>
        {user && status !== "crisis" && <fieldset disabled={status === "busy"} className="flex flex-col gap-2">
          <legend className="mb-2 text-[14px]">{portrait[locale].when}</legend>
          <div className="flex flex-wrap gap-2">
            {[...ASK_DAYS, null].map(n => (
              <button key={n ?? "none"} type="button" aria-pressed={days === n} onClick={() => setDays(n)}
                className={`glass min-h-11 rounded-full px-4 text-[14px] ${days === n ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : "text-muted"}`}>
                {n === null ? scenes[locale].noAgain : fmt(scenes[locale].days, { n })}
              </button>
            ))}
          </div>
          {days !== null && <>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={mail} onChange={e => setMail(e.target.checked)} className="size-5 accent-[var(--tab-active)]" />
              <span className="text-[14px]">{t.journal.remindMail}</span>
            </label>
            <p className="text-[12px] leading-5 text-soft">{t.journal.remindHint}</p>
          </>}
        </fieldset>}
        {status === "failed" && <p role="alert" className="text-sm text-danger">{t.common.error}</p>}
        {status === "crisis" ? <HelpResources /> : user ? (
          <button type="button" disabled={!step.trim() || status === "busy"} className="btn-primary w-full" onClick={save}>
            {status === "failed" ? t.common.retry : c.save}
          </button>
        ) : <Link className="btn-ghost glass" href={href("/login")} onClick={() => back && scratch.set("returnTo", back)}>{t.login.submit}</Link>}
      </div>
    </details>
  );
}
