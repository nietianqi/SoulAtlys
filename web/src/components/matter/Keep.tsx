"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";

export type KeepState = { keep: boolean | null };

/** 要不要自动记下每次占卜。keep 为 null 表示还没问过 */
export function useKeep() {
  const { user } = useSession();
  const { locale } = useI18n();
  const state = useApi<KeepState>(user ? "/readings/keep" : null, locale, String(user?.id));
  const { setData } = state;
  return {
    keep: state.data?.keep,
    asked: state.data ? state.data.keep != null : undefined,
    set: async (keep: boolean) => setData(await api<KeepState>("/readings/keep", { method: "PUT", body: { keep } })),
  };
}

/** 只问一次：以后都帮你记下吗 */
export function KeepPrompt({ onChoose }: { onChoose: (keep: boolean) => Promise<void> }) {
  const { t, locale } = useI18n();
  const c = scenes[locale];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const choose = async (keep: boolean) => {
    setBusy(true);
    setFailed(false);
    try {
      await onChoose(keep);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-labelledby="keep" className="glass flex w-full flex-col gap-3 rounded-[24px] px-5 py-4 text-left">
      <div>
        <h2 id="keep" className="text-[16px] font-semibold">{c.keep}</h2>
        <p className="mt-1 text-[13px] leading-6 text-muted">{c.keepHint}</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" disabled={busy} onClick={() => choose(true)} className="btn-primary grow !px-4 !text-[15px]">{c.keepYes}</button>
        <button type="button" disabled={busy} onClick={() => choose(false)} className="btn-ghost glass grow !px-4 !text-[15px]">{c.keepNo}</button>
      </div>
      {failed && <p role="alert" className="text-sm text-danger">{t.common.error}</p>}
    </section>
  );
}

/** 牌历里的开关，随时可以改 */
export function KeepSwitch() {
  const { t, locale } = useI18n();
  const c = scenes[locale];
  const state = useKeep();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (state.asked === undefined) return null;
  const change = async (on: boolean) => {
    setBusy(true);
    setFailed(false);
    try {
      await state.set(on);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="glass rounded-[20px] px-4 py-2">
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={state.keep === true} disabled={busy} onChange={(e) => change(e.target.checked)} className="size-5 shrink-0 accent-[var(--tab-active)]" />
        <span className="text-[14px] leading-6">{c.keepSwitch}</span>
      </label>
      {failed && <p role="alert" className="text-sm text-danger">{t.common.error}</p>}
    </div>
  );
}
