"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { study } from "@/i18n/study";
import { api } from "@/lib/api";
import { errorText } from "@/lib/talk";

/** 单独征得同意，把这次作答计入在日适应报告。默认不勾，勾上或取消都马上生效；没存上就退回原来的样子 */
export function StudyConsent({ attempt, agreed }: { attempt: number; agreed: boolean }) {
  const { t, href, locale } = useI18n();
  const c = study[locale];
  const [on, set] = useState(agreed);
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  async function change(agree: boolean) {
    wait(true);
    fail(null);
    set(agree);
    try {
      await api(`/quiz-attempts/${attempt}/study`, { method: "PUT", body: { agree }, locale });
    } catch (e) {
      set(!agree);
      fail(errorText(t, e));
    } finally {
      wait(false);
    }
  }
  return (
    <section aria-labelledby="study" className="glass flex flex-col gap-2 rounded-[22px] px-5 py-4">
      <h3 id="study" className="text-[15px] font-semibold leading-6 [&:lang(ko)]:break-keep">{c.title}</h3>
      <p className="text-[14px] leading-6">{c.ask}</p>
      <p className="text-[13px] leading-6 text-muted">{c.detail} <Link href={href("/privacy-policy")} className="text-tab underline">{c.policy}</Link></p>
      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input type="checkbox" checked={on} disabled={busy} onChange={(e) => change(e.target.checked)} className="size-5 shrink-0 accent-[var(--tab-active)]" />
        {c.agree}
      </label>
      <p role="status" className="text-[13px] leading-6 text-tab empty:hidden">{on && !busy ? c.on : ""}</p>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </section>
  );
}
