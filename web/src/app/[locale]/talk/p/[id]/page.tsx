"use client";
import { payment } from "@/i18n/payment";
import type { Sales } from "@/lib/talk";

import { care } from "@/i18n/care";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { WaitFor } from "@/components/talk/People";
import { Chip, Glyph, Notice, SectionTitle } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi, useBrowserValue } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import {
  TOKYO,
  errorText,
  formatClock,
  formatDay,
  formatSlot,
  tokyoDate,
  useTimeZone,
  yen,
  type Booking,
  type Direction,
  type Mode,
  type ProviderDetail,
  type SessionLang,
} from "@/lib/talk";

type Pick = { providerId?: number; day?: string | null; mode?: Mode | null; lang: SessionLang; direction: Direction | null; source: string };

/** 服务者主页：资格、介绍、限制和可约时段（PRD F08、F09） */
export default function ProviderPage() {
  const { id } = useParams<{ id: string }>();
  const { t, href, locale } = useI18n();
  const { data, error, loading } = useApi<ProviderDetail>(`/talk/providers/${id}`, locale);
  const raw = useBrowserValue(() => scratch.raw("talkPick"));

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={data?.card.kind === "COUNSELOR" ? t.talk.counsel : t.talk.listen} backHref={href("/talk")} />
      {loading && <p className="mt-20 text-center text-muted">{t.common.loading}</p>}
      {error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{error.code === "PROVIDER_UNAVAILABLE" ? t.provider.unavailable : errorText(t, error)}</Notice>
        </div>
      )}
      {!loading && data && raw !== undefined && <Detail key={data.card.id} detail={data} pick={raw ? (JSON.parse(raw) as Pick) : null} />}
    </main>
  );
}

function Detail({ detail, pick: selected }: { detail: ProviderDetail; pick: Pick | null }) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const router = useRouter();
  const zone = useTimeZone();
  const p = detail.card;
  const pick = selected?.providerId && selected.providerId !== p.id ? null : selected;
  const [lang, setLang] = useState<SessionLang>(pick && p.languages.includes(pick.lang) ? pick.lang : p.languages[0]);
  const [mode, setMode] = useState<Mode>(pick?.mode && p.modes.includes(pick.mode) ? pick.mode : p.modes[0]);
  const sales=useApi<Sales>("/talk/open",locale);
  const [slotId, setSlotId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const byDay = new Map<string, typeof detail.slots>();
  for (const s of detail.slots) {
    const d = tokyoDate(Date.parse(s.startsAt));
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const chosen = detail.slots.find((s) => s.id === slotId) ?? null;
  const otherZone = zone && zone !== TOKYO ? zone : null;

  const book = async () => {
    if (!chosen) return;
    if (!user) {
      scratch.set("returnTo", `/talk/p/${p.id}`);
      router.push(href("/login"));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const direction = pick?.direction && p.directions.includes(pick.direction) ? pick.direction : null;
      const b = await api<Booking>("/talk/bookings", {
        method: "POST",
        locale,
        body: { slotId: chosen.id, lang, mode, direction, source: pick?.source ?? "DIRECT" },
      });
      router.push(href(`/talk/book/${b.code}`));
    } catch (e) {
      setErr(errorText(t, e));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
      <section className="glass flex items-center gap-4 rounded-[26px] p-5">
        <Glyph text={p.glyph} size={64} />
        <div className="flex flex-col gap-1">
          <h2 className="serif text-[22px] font-bold">{p.name}</h2>
          <span className="text-[13px] text-muted">
            {p.kind === "COUNSELOR" ? t.talk.counsel : t.talk.listen} · {fmt(t.talk.price, { price: yen(p.price, locale), minutes: p.minutes })}
          </span>
          {detail.certifiedReply && (
            <span className="flex items-center gap-1 text-[12px] text-accent">
              <Icon name="check" size={14} />
              {t.provider.certified}
            </span>
          )}
        </div>
      </section>

      {p.kind === "LISTENER" && <Notice>{t.talk.notTherapy}</Notice>}

      <section className="glass flex flex-col gap-2 rounded-[22px] px-5 py-4 text-[14px]">
        {p.qualification ? (
          <>
            <Row label={t.provider.qualification} value={p.qualification.name} />
            <Row label={t.provider.issuer} value={p.qualification.issuer} />
            <Row label={t.provider.verifiedOn} value={`${p.qualification.verifiedOn} · ${t.talk.verified}`} />
          </>
        ) : (
          p.trainingOn && <Row label={t.provider.training} value={p.trainingOn} />
        )}
        <Row label={t.provider.directions} value={p.directions.map((d) => t.directions[d]).join(" · ")} />
      </section>

      {detail.bio && (
        <section className="flex flex-col gap-2">
          <SectionTitle
            right={detail.bioLang && detail.bioLang !== locale && <span className="text-[12px] text-soft">{fmt(t.provider.originalLang, { lang: t.langs[detail.bioLang] })}</span>}
          >
            {t.provider.about}
          </SectionTitle>
          <p className="whitespace-pre-wrap text-[15px] leading-7">{detail.bio}</p>
        </section>
      )}
      {detail.limits && (
        <section className="flex flex-col gap-2">
          <SectionTitle>{t.provider.limits}</SectionTitle>
          <p className="whitespace-pre-wrap text-[14px] leading-6 text-muted">{detail.limits}</p>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1">
          <span className="w-20 text-[14px] text-muted">{t.provider.languages}</span>
          {p.languages.map((l) => (
            <Chip key={l} active={lang === l} onClick={() => setLang(l)}>
              {t.langs[l]}
            </Chip>
          ))}
        </div>
        <p className="-mt-2 pl-20 text-[12px] leading-5 text-soft">{t.talk.sessionLangHint}</p>
        <div className="flex flex-wrap items-center gap-1">
          <span className="w-20 text-[14px] text-muted">{t.provider.modes}</span>
          {p.modes.map((m) => (
            <Chip key={m} active={mode === m} onClick={() => setMode(m)}>
              {t.modes[m]}
            </Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle right={<span className="text-[12px] text-soft">{t.provider.tokyo}</span>}>{t.provider.pickSlot}</SectionTitle>
        {detail.slots.length === 0 && (
          <>
            <p className="text-[14px] text-muted">{t.provider.noSlots}</p>
            <WaitFor providerId={p.id} lang={lang} mode={mode} />
          </>
        )}
        {pick?.day && byDay.size > 0 && !byDay.has(pick.day) && <Notice>{pick.day} · {care[locale].noSlot}</Notice>}
        {[...byDay.entries()].sort(([a], [b]) => Number(b === pick?.day) - Number(a === pick?.day)).map(([day, slots]) => (
          <div key={day} className="flex flex-col gap-2">
            <h3 className="text-[13px] font-semibold text-muted">{day === pick?.day && "★ "}{formatDay(slots[0].startsAt, locale)}</h3>
            <div className="grid grid-cols-4 gap-2">
              {slots.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={slotId === s.id}
                  onClick={() => setSlotId(s.id)}
                  className={`flex min-h-11 flex-col items-center justify-center rounded-[14px] text-[14px] ${
                    slotId === s.id ? "bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] font-semibold text-[var(--on-primary)]" : "glass"
                  }`}
                >
                  {formatClock(s.startsAt, locale)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {chosen && otherZone && (
        <p className="text-center text-[12px] text-soft">
          {t.provider.local}：{formatSlot(chosen.startsAt, locale, otherZone)}
        </p>
      )}
      {!sales.loading && !sales.data?.sales && <Notice>{payment[locale].closed}</Notice>}
      {err && <Notice tone="danger">{err}</Notice>}
      <div className="sticky bottom-[max(12px,env(safe-area-inset-bottom))] flex flex-col gap-2">
        <button type="button" disabled={!chosen || busy || !sales.data?.sales} onClick={book} className="btn-primary w-full">
          {chosen ? fmt(t.provider.book, { time: formatSlot(chosen.startsAt, locale) }) : t.provider.pickSlot}
        </button>
        {!user && (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/talk/p/${p.id}`)} className="text-center text-[13px] text-muted">
            {t.talk.loginFirst}
          </Link>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-24 shrink-0 text-muted">{label}</span>
      <span className="flex-1">{value}</span>
    </div>
  );
}
