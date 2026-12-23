"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { care } from "@/i18n/care";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useFormRound } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { JournalSaved } from "@/lib/types";
import { uuid } from "@/lib/uuid";

type Props = { area?: string | null; tip?: string; quick?: boolean };

export function SmallStep(props: Props) {
  const { user } = useSession();
  const [round, done] = useFormRound();
  return <Editor key={`${user?.id ?? "guest"}-${round}`} onSaved={done} {...props} />;
}

function Editor({ area, tip, quick, onSaved }: Props & { onSaved: () => void }) {
  const { user } = useSession();
  const { t, href, locale } = useI18n();
  const c = care[locale];
  const router = useRouter();
  const initial = tip ?? (area === "LOVE" || area === "PEOPLE" || area === "JAPAN_LIFE" ? c[area] : c.general);
  const [step, setStep] = useState(initial);
  const [clientKey] = useState(uuid);
  const [status, setStatus] = useState<"ready" | "busy" | "failed" | "crisis">("ready");

  async function save() {
    if (!user || !step.trim() || status === "busy") return;
    setStatus("busy");
    try {
      // 只发送独立行动，重试沿用同一个幂等键。
      const saved = await api<JournalSaved>("/entries", {
        method: "POST", body: { clientKey, nextStep: step.trim() },
      });
      onSaved();
      if (saved.crisis) setStatus("crisis");
      else router.push(href(`/journal/${saved.entry.id}`));
    } catch { setStatus("failed"); }
  }

  return (
    <details className="glass-strong rounded-[22px] px-4 py-2" open={!quick}>
      <summary className="min-h-11 cursor-pointer content-center text-[15px] font-semibold text-tab">{quick ? c.quick : c.action}</summary>
      <div className="flex flex-col gap-3 pb-2">
        <textarea className="field" rows={3} aria-label={c.action} maxLength={500} value={step}
          disabled={status !== "ready"} onChange={e => setStep(e.target.value)} />
        <p className="text-[13px] leading-6 text-muted">{user ? c.privateNote : c.guest}</p>
        {status === "failed" && <p role="alert" className="text-sm text-danger">{t.common.error}</p>}
        {status === "crisis" ? <HelpResources /> : user ? (
          <button type="button" disabled={!step.trim() || status === "busy"} className="btn-primary w-full" onClick={save}>
            {status === "failed" ? t.common.retry : c.save}
          </button>
        ) : <Link className="btn-ghost glass" href={href("/login")}>{t.login.submit}</Link>}
      </div>
    </details>
  );
}
