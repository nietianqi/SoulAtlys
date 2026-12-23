"use client";

import Link from "next/link";
import { discovery } from "@/i18n/discovery";
import { useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Orb } from "@/components/divination/fx/Orb";
import { ProfileSections } from "@/components/divination/ProfileSections";
import { ResultExits } from "@/components/divination/ResultExits";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { fitFontSize, isSameName, isValidMonthDay, signFor } from "@/lib/divination";
import { scratch, useApi } from "@/lib/hooks";
import type { SignProfile, ZodiacSign } from "@/lib/types";

/** 十二星座（PRD F04）：选择星座，或填生日的月和日按固定日期表对应。不限次，不保存。 */
export default function ZodiacPage() {
  const { t, href, locale } = useI18n();
  const signs = useApi<ZodiacSign[]>("/zodiac", locale);
  const [code, setCode] = useState<string | null>(null);
  const profile = useApi<SignProfile>(code ? `/zodiac/${code}` : null, locale);
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [invalid, setInvalid] = useState(false);

  const range = (s: ZodiacSign) => fmt(t.zodiac.range, { from: monthDay(s.from, locale), to: monthDay(s.to, locale) });

  const open = (next: string | null) => {
    setCode(next);
    window.scrollTo({ top: 0 });
  };

  const findByBirthday = () => {
    const m = Number(month);
    const d = Number(day);
    const found = isValidMonthDay(m, d) ? signFor(m, d, signs.data ?? []) : null;
    setInvalid(!found);
    if (found) open(found);
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_60%_at_50%_20%,rgba(120,136,230,0.26),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_20%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={t.zodiac.title} backHref={href("/explore#tarot")} onBack={code ? () => open(null) : undefined} />

      {!code && (
        <div className="relative flex flex-col gap-5 px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
          <section aria-labelledby="pick" className="flex flex-col gap-3">
            <h2 id="pick" className="serif px-1 text-[22px] font-bold">
              {t.zodiac.pick}
            </h2>
            {signs.loading && <p className="px-1 text-sm text-muted">{t.common.loading}</p>}
            {signs.error && (
              <button type="button" onClick={signs.reload} className="glass min-h-12 rounded-2xl text-sm">
                {t.common.error} {t.common.retry}
              </button>
            )}
            <ul className="grid grid-cols-3 gap-2.5">
              {(signs.data ?? []).map((s) => (
                <li key={s.code}>
                  <button
                    type="button"
                    onClick={() => open(s.code)}
                    className="glass flex w-full flex-col items-center gap-0.5 rounded-[20px] px-1 pb-3 pt-2.5"
                  >
                    <span aria-hidden="true" className="serif text-[28px] leading-9 text-accent [font-variant-emoji:text]">
                      {s.glyph}
                      {"\uFE0E"}
                    </span>
                    <span className="text-[15px] font-semibold">{s.name}</span>
                    <span className="text-[12px] text-soft">{range(s)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="by-birthday" className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
            <h2 id="by-birthday" className="text-[15px] font-semibold">
              {t.zodiac.byBirthday}
            </h2>
            <div className="flex items-center gap-2">
              <label className="flex flex-1 items-center gap-1.5">
                <select
                  value={month}
                  onChange={(e) => {
                    setMonth(e.target.value);
                    setInvalid(false);
                  }}
                  className="field min-h-12 flex-1 rounded-2xl"
                  aria-label={t.zodiac.month}
                >
                  <option value="">—</option>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
                <span className="text-[15px] text-muted">{t.zodiac.month}</span>
              </label>
              <label className="flex flex-1 items-center gap-1.5">
                <select
                  value={day}
                  onChange={(e) => {
                    setDay(e.target.value);
                    setInvalid(false);
                  }}
                  className="field min-h-12 flex-1 rounded-2xl"
                  aria-label={t.zodiac.day}
                >
                  <option value="">—</option>
                  {Array.from({ length: 31 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
                <span className="text-[15px] text-muted">{t.zodiac.day}</span>
              </label>
            </div>
            {invalid && (
              <p role="alert" className="text-[13px] text-danger">
                {t.zodiac.invalid}
              </p>
            )}
            <button type="button" onClick={findByBirthday} disabled={!month || !day || !signs.data} className="btn-primary">
              {t.zodiac.find}
            </button>
            <p className="text-[12px] leading-5 text-soft">{t.zodiac.onlyMonthDay}</p>
          </section>
          <p className="px-1 text-center text-[12px] text-soft">{t.common.entertainment}</p>
        </div>
      )}

      {code && (
        <div className="relative flex flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          {profile.loading && !profile.data && <p className="mt-16 text-muted">{t.common.loading}</p>}
          {profile.error && (
            <div className="mt-16 flex flex-col items-center gap-4">
              <p className="text-muted">{t.common.error}</p>
              <button type="button" onClick={() => open(null)} className="btn-primary">
                {t.zodiac.other}
              </button>
            </div>
          )}
          {profile.data && (
            <>
              <span className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[12px] text-muted ring-1 ring-[var(--glass-border)]">
                {t.common.entertainment}
              </span>
              <div className="flex flex-col items-center gap-1">
                <div aria-hidden="true">
                  <Orb key={profile.data.sign.code} className="size-[104px] [font-variant-emoji:text]">
                    {profile.data.sign.glyph}
                    {"\uFE0E"}
                  </Orb>
                </div>
                <h2
                  className="serif mt-2 text-center font-bold tracking-[0.12em]"
                  style={{ fontSize: fitFontSize(profile.data.sign.name, 330, 34, 24, 0.12) }}
                >
                  {profile.data.sign.name}
                </h2>
                {!isSameName(profile.data.sign.name, profile.data.sign.nameEn) && (
                  <p className="text-[13px] tracking-[0.25em] text-muted">{profile.data.sign.nameEn.toUpperCase()}</p>
                )}
                <p className="text-[12px] text-soft">{range(profile.data.sign)}</p>
              </div>
              <Link className="btn-primary" onClick={()=>scratch.set("outlookSign", code)} href={href("/outlook?sign=" + encodeURIComponent(profile.data.sign.code))}>
                {profile.data.sign.name} · {discovery[locale].forecast}
              </Link>
              <dl className="glass grid w-full grid-cols-3 divide-x divide-[var(--glass-border)] rounded-[22px] py-3 text-center">
                {(["element", "mode", "ruler"] as const).map((key) => (
                  <div key={key} className="min-w-0 px-1.5">
                    <dt className="text-[12px] text-muted">{t.divination.facts[key]}</dt>
                    <dd className="mt-0.5 text-[14px] font-semibold [overflow-wrap:anywhere]">{profile.data?.facts[key]}</dd>
                  </div>
                ))}
              </dl>
              <ProfileSections profile={profile.data.profile} detail={profile.data.detail} />
              <ResultExits
                recommendation={profile.data.recommendation}
                journal={{
                  kind: "ZODIAC",
                  label: `${t.zodiac.title} · ${profile.data.sign.name}`,
                  prompt: profile.data.profile.tip,
                }}
                secondary={{ label: t.zodiac.other, icon: "orbit", onClick: () => open(null) }}
              />
            </>
          )}
        </div>
      )}
      <div className="relative px-5">
        <AdSlot ready={Boolean(code && profile.data)} />
      </div>
    </main>
  );
}

function monthDay(mmdd: string, locale: string): string {
  const [m, d] = mmdd.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, d)));
}
