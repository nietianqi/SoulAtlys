"use client";
import { useDayApi } from "@/lib/dayApi";

import { motion, useAnimate } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StarField } from "@/components/art/StarField";
import { ThemedArt } from "@/components/art/ThemedArt";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { ThemeChips } from "@/components/tarot/ThemeChips";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { parse, scratch, useBrowserValue } from "@/lib/hooks";
import type { DailyCard, ThemeKey } from "@/lib/types";

export default function DailyDrawPage() {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const today = useDayApi<DailyCard>("/tarot/daily", locale);
  // 上次选的主题（换个主题回来时保留），用户点选后以点选为准
  const stored = parse<ThemeKey>(useBrowserValue(() => scratch.raw("dailyTheme")));
  const [picked, setPicked] = useState<ThemeKey | null | undefined>(undefined);
  const theme = picked === undefined ? stored : picked;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [scope, animate] = useAnimate();

  const drawn = Boolean(today.data);

  const start = async () => {
    setBusy(true);
    setError(false);
    scratch.set("dailyTheme", theme);
    try {
      if (!drawn) {
        // 抽牌动画和请求同时进行；牌由服务端按日期决定，同一天重开不变
        const request = api<DailyCard>("/tarot/daily", { method: "POST", body: { theme }, locale });
        await Promise.all([request, animate(scope.current, { scale: [1, 1.06, 0.9], y: [0, -14, 40], opacity: [1, 1, 0] }, { duration: 0.9, ease: "easeInOut" })]);
      }
      router.push(href("/tarot/daily/result"));
    } catch {
      setError(true);
      setBusy(false);
      animate(scope.current, { scale: 1, y: 0, opacity: 1 }, { duration: 0.3 });
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      {/* 上半部是夜空，下半部过渡到页面底色 */}
      <div className="absolute inset-x-0 top-0 h-[460px] bg-[linear-gradient(180deg,var(--hero-from)_0%,var(--hero-to)_70%,transparent_100%)]" />
      <StarField count={200} className="h-[460px]" />
      <svg aria-hidden="true" viewBox="0 0 390 120" className="pointer-events-none absolute inset-x-0 top-[72px] w-full text-[#f3dfaa]">
        <path d="M-10 118C70 30 320 30 400 118" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
        <path d="M195 8c1 10 5 14 14 15-9 1-13 5-14 15-1-10-5-14-14-15 9-1 13-5 14-15Z" fill="currentColor" />
      </svg>

      <TopBar title={t.draw.title} backHref={href("/")} onDark />

      <div className="relative z-10 flex flex-1 flex-col px-5">
        <h2 id="ask" className="serif mt-12 text-center text-[30px] font-bold tracking-wide text-[var(--hero-ink)]">
          {t.draw.ask}
        </h2>
        <p className="mb-5 mt-2 text-center text-[13px] text-[var(--hero-muted)]">{t.draw.hint}</p>
        <ThemeChips value={theme} onChange={setPicked} labelId="ask" />

        <motion.div
          ref={scope}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="relative mx-auto mt-4 w-full max-w-[380px]"
        >
          <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
            <ThemedArt name="draw-stage" width={380} height={320} className="feather-radial h-auto w-full" priority />
          </motion.div>
        </motion.div>

        <div className="mt-auto flex flex-col items-center gap-3 pb-[max(24px,env(safe-area-inset-bottom))] pt-4">
          {error && (
            <p role="alert" className="text-sm text-danger">
              {t.common.error}
            </p>
          )}
          <button type="button" onClick={today.error && today.error.code !== "NOT_DRAWN" ? today.reload : start} disabled={busy || today.loading || (!today.data && !today.error)} className="btn-primary w-full max-w-[340px]">
            {today.error && today.error.code !== "NOT_DRAWN" ? t.common.retry : drawn ? t.draw.view : t.draw.start}
          </button>
          <p className="flex items-center gap-1.5 text-[12px] text-muted">
            <Icon name="sparkle" size={12} className="text-accent" />
            {t.draw.footer} · {t.draw.onePerDay}
          </p>
        </div>
      </div>
    </main>
  );
}
