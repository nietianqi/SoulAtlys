"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Orb, RollingNumber } from "@/components/divination/fx/Orb";
import { ProfileSections } from "@/components/divination/ProfileSections";
import { ResultExits } from "@/components/divination/ResultExits";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Folded } from "@/components/tools/GuideFold";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { fitFontSize, isValidBirthday, lifePathSteps } from "@/lib/divination";
import { useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { LifePathProfile } from "@/lib/types";
import { countUse } from "@/lib/visits";

type Fields = { year: string; month: string; day: string };
type Result = { number: number; steps: { digits: string; sum: number }[] };

/**
 * 生命灵数（PRD F04、F13）。生日只在设备上计算，接口只收到算好的数字。
 * 登录用户勾选“记住生日”时才把生日存进账户，取消勾选即删除。
 */
export function Numerology({ children }: { children?: ReactNode }) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const saved = useApi<{ birthday: string | null }>(user ? "/me/birthday" : null);
  const [edited, setEdited] = useState<Fields | null>(null);
  const [rememberPicked, setRememberPicked] = useState<boolean | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const profile = useApi<LifePathProfile>(result ? `/numerology/${result.number}` : null, locale);

  const savedBirthday = user ? (saved.data?.birthday ?? null) : null;
  const fields = edited ?? fromIso(savedBirthday);
  const remember = Boolean(user) && (rememberPicked ?? Boolean(savedBirthday));

  const change = (key: keyof Fields, value: string) => {
    setEdited({ ...fields, [key]: value.replace(/\D/g, "") });
    setInvalid(false);
  };

  const show = (next: Result | null) => {
    setResult(next);
    window.scrollTo({ top: 0 });
  };

  const calc = () => {
    const [y, m, d] = [fields.year, fields.month, fields.day].map(Number);
    if (!isValidBirthday(y, m, d)) {
      setInvalid(true);
      return;
    }
    const steps = lifePathSteps(y, m, d);
    show({ number: steps[steps.length - 1].sum, steps });
    countUse();

    // 只有勾选时才保存；取消勾选时删除已保存的生日。失败不影响在设备上看到结果
    if (!user) return;
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (remember && iso !== savedBirthday) {
      api("/me/birthday", { method: "PUT", body: { birthday: iso } })
        .then(() => saved.setData({ birthday: iso }))
        .catch(() => {});
    } else if (!remember && savedBirthday) {
      api("/me/birthday", { method: "DELETE" })
        .then(() => saved.setData({ birthday: null }))
        .catch(() => {});
    }
  };

  const field = (key: keyof Fields, label: string, length: number, autoComplete: string) => (
    <label className="flex items-center gap-1.5" style={{ flex: length === 4 ? 1.5 : 1 }}>
      <input
        value={fields[key]}
        onChange={(e) => change(key, e.target.value)}
        inputMode="numeric"
        maxLength={length}
        autoComplete={autoComplete}
        aria-label={label}
        aria-invalid={invalid}
        className="field min-h-12 w-full min-w-0 rounded-2xl text-center text-[18px] tabular-nums"
      />
      <span className="shrink-0 text-[15px] text-muted">{label}</span>
    </label>
  );

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_60%_at_50%_20%,rgba(120,136,230,0.26),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_20%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={t.numerology.title} backHref={href("/explore#tarot")} onBack={result ? () => show(null) : undefined} />

      {!result && (
        <div className="relative flex flex-col gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <div className="mt-2 flex flex-col items-center gap-3 text-center">
            <span
              aria-hidden="true"
              className="flex size-[88px] items-center justify-center rounded-full bg-[linear-gradient(160deg,var(--hero-from),var(--hero-to))] text-[#f3dfaa] ring-2 ring-[#d9b878]/60"
            >
              <Icon name="hash" size={40} />
            </span>
            <p className="text-[15px] leading-7 text-muted">{t.numerology.lead}</p>
          </div>

          <form
            className="glass flex flex-col gap-4 rounded-[24px] px-5 py-5"
            onSubmit={(e) => {
              e.preventDefault();
              calc();
            }}
          >
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-[15px] font-semibold">{t.numerology.birthday}</legend>
              <div className="flex items-center gap-2">
                {field("year", t.numerology.year, 4, "bday-year")}
                {field("month", t.numerology.month, 2, "bday-month")}
                {field("day", t.numerology.day, 2, "bday-day")}
              </div>
            </fieldset>
            {invalid && (
              <p role="alert" className="text-[13px] text-danger">
                {t.numerology.invalid}
              </p>
            )}

            {user ? (
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRememberPicked(e.target.checked)}
                  className="mt-1 size-5 shrink-0 accent-[var(--tab-active)]"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px]">{t.numerology.remember}</span>
                  <span className="text-[12px] leading-5 text-soft">{t.numerology.rememberHint}</span>
                </span>
              </label>
            ) : (
              <p className="text-[13px] leading-6 text-muted">
                <Link href={href("/login")} className="text-accent underline underline-offset-4">
                  {t.me.login}
                </Link>{" "}
                · {t.numerology.loginToRemember}
              </p>
            )}

            <button type="submit" disabled={!fields.year || !fields.month || !fields.day} className="btn-primary">
              {t.numerology.calc}
            </button>
            {!remember && (
              <p className="flex items-center justify-center gap-1.5 text-[12px] text-soft">
                <Icon name="lock" size={12} />
                {t.numerology.local}
              </p>
            )}
          </form>
          <p className="text-center text-[12px] text-soft">{t.common.entertainment}</p>
        </div>
      )}

      {result && (
        <div className="relative flex flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <span className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[12px] text-muted ring-1 ring-[var(--glass-border)]">
            {t.common.entertainment}
          </span>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[13px] text-muted">{t.numerology.yourNumber}</span>
            <Orb className="size-[112px] font-bold">
              <RollingNumber value={result.number} />
            </Orb>
            {profile.data && (
              <h2
                className="serif mt-2 text-center font-bold tracking-[0.12em]"
                style={{ fontSize: fitFontSize(profile.data.title, 330, 30, 22, 0.12) }}
              >
                {profile.data.title}
              </h2>
            )}
            <p className="text-center text-[12px] tabular-nums text-soft">
              {result.steps.map((s) => fmt(t.numerology.steps, { digits: s.digits.split("").join("+"), sum: s.sum })).join(" → ")}
            </p>
          </div>

          {profile.loading && !profile.data && <p className="text-muted">{t.common.loading}</p>}
          {profile.error && (
            <button type="button" onClick={profile.reload} className="glass min-h-12 w-full rounded-2xl text-sm">
              {t.common.error} {t.common.retry}
            </button>
          )}
          {profile.data && (
            <>
              <ProfileSections profile={profile.data.profile} detail={profile.data.detail} />
              <ResultExits
                recommendation={profile.data.recommendation}
                journal={{
                  kind: "NUMEROLOGY",
                  label: `${t.numerology.title} · ${profile.data.number} ${profile.data.title}`,
                  prompt: profile.data.profile.tip,
                }}
                secondary={{ label: t.numerology.again, icon: "refresh", onClick: () => show(null) }}
              />
            </>
          )}
        </div>
      )}
      <Folded value={!!result}>{children}</Folded>
    </main>
  );
}

function fromIso(iso: string | null): Fields {
  if (!iso) return { year: "", month: "", day: "" };
  const [y, m, d] = iso.split("-");
  return { year: y, month: String(Number(m)), day: String(Number(d)) };
}
