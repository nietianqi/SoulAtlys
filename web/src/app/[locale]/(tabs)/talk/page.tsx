"use client";
import { payment } from "@/i18n/payment";
import type { Sales } from "@/lib/talk";

import { care } from "@/i18n/care";
import { SmallStep } from "@/components/SmallStep";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { People } from "@/components/talk/People";
import { Chip, Glyph, Notice, Segmented } from "@/components/ui";
import { aftertalk } from "@/i18n/aftertalk";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import {
  DIRECTIONS,
  SESSION_LANGS,
  errorText,
  formatDay,
  formatSlot,
  tokyoDate,
  tokyoStartIso,
  useNow,
  useQuery,
  yen,
  type Direction,
  type Kind,
  type Mode,
  type Person,
  type ProviderCard,
  type SessionLang,
  type WaitlistEntry,
} from "@/lib/talk";

const LANG_KEY = "sa.sessionLang";

/**
 * 找人倾诉 / 找咨询（PRD F08）。只按地区、会谈语言、方向和可约档期筛选，不读取心事、牌面或测评答案。
 * 从测评结果页进入时带上方向和来源。
 */
export default function TalkPage() {
  const query = useQuery();
  if (query === undefined) return <main className="min-h-dvh" />;
  return <TalkSearch key={query.toString()} query={query} />;
}

function TalkSearch({ query }: { query: URLSearchParams }) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const c = care[locale];
  const now = useNow(60_000);

  const initialKind: Kind = query.get("type") === "counsel" || query.get("kind") === "COUNSELOR" ? "COUNSELOR" : "LISTENER";
  const initialDirection = DIRECTIONS.find((d) => d === query.get("direction")) ?? null;
  const source = query.get("source") === "QUIZ" || query.get("source") === "COMMUNITY" ? query.get("source")! : "DIRECT";

  const [kind, setKind] = useState<Kind>(initialKind);
  const [lang, setLangState] = useState<SessionLang>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return SESSION_LANGS.find(l => l === query.get("lang")) ?? SESSION_LANGS.find((l) => l === saved) ?? (locale as SessionLang);
  });
  const [direction, setDirection] = useState<Direction | null>(initialDirection);
  const [day, setDay] = useState<string | null>(() => {
    const date = query.get("day");
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) ? date : null;
  });
  const [exclude, setExclude] = useState(query.get("exclude"));
  const [pref, setPref] = useState<Mode | null>(query.get("mode") === "TEXT" ? "TEXT" : query.get("mode") === "VOICE" ? "VOICE" : null);
  const sales=useApi<Sales>("/talk/open",locale);
  const mode = kind === "COUNSELOR" ? "VIDEO" : pref && sales.data?.modes.includes(pref) ? pref : null;
  const offered = sales.data?.modes.some(m=>kind==="COUNSELOR"?m==="VIDEO":m!=="VIDEO");
  const [joining, setJoining] = useState(false);
  const [waitNote, setWaitNote] = useState<string | null>(null);

  const setLang = (l: SessionLang) => {
    localStorage.setItem(LANG_KEY, l);
    setLangState(l);
    setWaitNote(null);
  };

  const params = new URLSearchParams({ kind, lang });
  if (direction) params.set("direction", direction);
  if (mode) params.set("mode", mode);
  if (exclude) params.set("exclude", exclude);
  const fromDate = day ?? (now === null ? null : tokyoDate(now));
  const toDate = day ?? (now === null ? null : tokyoDate(now + 6 * 86_400_000));
  if (fromDate && toDate) {
    params.set("from", tokyoStartIso(fromDate));
    params.set("to", new Date(Date.parse(tokyoStartIso(toDate)) + 86_400_000).toISOString());
  }
  const matches = useApi<{ providers: ProviderCard[]; availability: "AVAILABLE" | "NO_PROVIDER" | "NO_SLOT" }>(
    now === null ? null : `/talk/matches?${params}`, locale);
  // 更改筛选时不展示上一组结果。
  const providers = matches.loading ? null : matches.data?.providers;
  const currentWait = (row: WaitlistEntry) => row.providerId === null && (row.excludeId ?? null) === (exclude ? Number(exclude) : null) && row.kind === kind && row.lang === lang && row.mode === mode &&
      row.direction === direction && row.fromDate === fromDate && row.toDate === toDate && row.status === "WAITING";
  const waitlist = useApi<WaitlistEntry[]>(user ? "/talk/waitlist" : null, locale);
  const people = useApi<Person[]>(user ? "/talk/people" : null, locale);

  // 筛选收起时显示的当前条件
  const chosen = [
    t.langs[lang],
    kind === "LISTENER" && mode ? t.modes[mode] : null,
    direction ? t.directions[direction] : null,
    day ? formatDay(tokyoStartIso(day), locale) : c.week,
  ].filter(Boolean);

  const days = now === null ? [] : Array.from({ length: 14 }, (_, i) => tokyoDate(now + i * 86_400_000));

  const pick = (providerId: number) => scratch.set("talkPick", { providerId, lang, mode, direction, source, day });

  const joinWaitlist = async () => {
    if (!user || !fromDate || !toDate || joining) return;
    setJoining(true);
    try {
      await api("/talk/waitlist", {
        method: "POST",
        body: { kind, lang, direction, mode, exclude: exclude ? Number(exclude) : null, fromDate, toDate },
      });
      setWaitNote(null);
      waitlist.reload();
    } catch (e) {
      setWaitNote(errorText(t, e));
    } finally { setJoining(false); }
  };

  const leaveWaitlist = async (id: number) => {
    try {
      await api(`/talk/waitlist/${id}`, { method: "DELETE" });
      setWaitNote(null);
      waitlist.reload();
      people.reload();
    } catch (e) { setWaitNote(errorText(t, e)); }
  };

  const rows: [string, string, string][] = [
    [t.talk.compareWho, t.talk.listenWho, t.talk.counselWho],
    [t.talk.compareFit, t.talk.listenFit, t.talk.counselFit],
    [t.talk.compareNot, t.talk.listenNot, t.talk.counselNot],
  ];

  return (
    <main className="talk-view flex flex-col gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between px-1">
        <h1 className="serif text-[26px] font-bold tracking-wide">{t.talk.title}</h1>
        <div className="flex items-center gap-1">
          <Link href={href("/bookings")} aria-label={t.bookings.title} className="flex size-11 items-center justify-center rounded-full">
            <Icon name="calendar" size={22} />
          </Link>
          <Link href={href("/help")} aria-label={t.common.help} className="flex size-11 items-center justify-center rounded-full">
            <Icon name="lifebuoy" size={21} />
          </Link>
        </div>
      </header>

      <Segmented
        label={t.talk.title}
        value={kind}
        onChange={v => { setKind(v); setWaitNote(null); }}
        options={[
          { value: "LISTENER", label: t.talk.listen },
          { value: "COUNSELOR", label: t.talk.counsel },
        ]}
      />

      <People people={(people.data ?? []).filter((p) => p.card.kind === kind)} onChanged={() => { people.reload(); waitlist.reload(); }} />

      <details className="service-summary glass overflow-hidden rounded-[22px] text-[13px]">
        <summary className="flex cursor-pointer items-center gap-3 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--chip-on)] text-tab">
            <Icon name={kind==="LISTENER"?"heart":"chat"}/>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <strong className="text-[15px]">{fmt(t.talk.price, { price: yen(kind==="LISTENER"?2000:5500, locale), minutes: kind==="LISTENER"?25:50 })}</strong>
            <span className="text-muted">{kind==="LISTENER"?t.talk.listenFit:t.talk.counselFit}</span>
          </span>
          <span className="flex items-center gap-1 text-tab">
            {{ "zh-Hans":"对比",ja:"比較",ko:"비교",en:"Compare" }[locale]}<Icon name="chevronRight" size={15}/>
          </span>
        </summary>
        <div className="grid grid-cols-[4.5rem_1fr_1fr] border-b border-line px-3 py-2 font-semibold">
          <span />
          <span className={`flex flex-col ${kind === "LISTENER" ? "text-tab" : "text-muted"}`}>
            {t.talk.listen}
            <span className="text-[12px] font-normal">{fmt(t.talk.price, { price: yen(2000, locale), minutes: 25 })}</span>
          </span>
          <span className={`flex flex-col ${kind === "COUNSELOR" ? "text-tab" : "text-muted"}`}>
            {t.talk.counsel}
            <span className="text-[12px] font-normal">{fmt(t.talk.price, { price: yen(5500, locale), minutes: 50 })}</span>
          </span>
        </div>
        {rows.map(([label, a, b]) => (
          <div key={label} className="grid grid-cols-[4.5rem_1fr_1fr] gap-2 px-3 py-2 leading-5">
            <span className="text-soft">{label}</span>
            <span className={kind === "LISTENER" ? "" : "text-muted"}>{a}</span>
            <span className={kind === "COUNSELOR" ? "" : "text-muted"}>{b}</span>
          </div>
        ))}
      </details>

      {!sales.loading && (!sales.data?.sales || !offered) && <Notice>{!sales.data?.sales ? payment[locale].closed : payment[locale].unavailable}</Notice>}
      {kind === "LISTENER" && <Notice>{t.talk.notTherapy}</Notice>}
      {source === "QUIZ" && <Notice tone="accent">{t.talk.fromQuiz}</Notice>}

      <details className="service-filters glass rounded-[22px]">
        <summary className="flex min-h-13 cursor-pointer items-center gap-3 px-4 py-2 text-[14px]">
          <strong className="shrink-0 text-[15px]">{c.filter}</strong>
          <span className="min-w-0 flex-1 text-right leading-5 text-muted">{chosen.join(" · ")}</span>
          <Icon name="chevronRight" size={16} className="shrink-0 text-tab" />
        </summary>
        <div className="flex flex-col gap-2 px-3 py-3">
          <div className="flex items-center gap-3 px-1 text-[14px]">
            <span className="w-16 shrink-0 text-muted">{t.talk.region}</span>
            <span className="font-medium">{t.talk.japan}</span>
          </div>
          {kind === "LISTENER" && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">{t.provider.modes}</span>
              {([null, "TEXT", "VOICE"] as const).filter(m=>!m||sales.data?.modes.includes(m)).map(m => (
                <Chip key={m ?? "any"} active={mode === m} onClick={() => { setPref(m); setWaitNote(null); }}>
                  {m ? t.modes[m] : c.anyMode}
                </Chip>
              ))}
            </div>
          )}
          <label className="flex items-center gap-3 px-1 text-[14px]">
            <span className="w-16 shrink-0 text-muted">{t.talk.sessionLang}</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as SessionLang)} className="field !min-h-10 !py-1.5">
              {SESSION_LANGS.map((l) => (
                <option key={l} value={l}>
                  {t.langs[l]}
                </option>
              ))}
            </select>
          </label>
          <p className="-mt-1 px-1 pl-[5.75rem] text-[12px] leading-5 text-soft">{t.talk.sessionLangHint}</p>

          <div className="flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
            <span className="w-16 shrink-0 text-[14px] text-muted">{t.talk.direction}</span>
            <Chip active={direction === null} onClick={() => { setDirection(null); setWaitNote(null); }}>
              {t.talk.anyDirection}
            </Chip>
            {DIRECTIONS.map((d) => (
              <Chip key={d} active={direction === d} onClick={() => { setDirection(d); setWaitNote(null); }}>
                {t.directions[d]}
              </Chip>
            ))}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
            <span className="w-16 shrink-0 text-[14px] text-muted">{t.talk.when}</span>
            <Chip active={day === null} onClick={() => { setDay(null); setWaitNote(null); }}>
              {c.week}
            </Chip>
            {days.map((d) => (
              <Chip key={d} active={day === d} onClick={() => { setDay(d); setWaitNote(null); }}>
                {formatDay(tokyoStartIso(d), locale)}
              </Chip>
            ))}
          </div>
        </div>
      </details>
      {exclude && <button type="button" onClick={() => setExclude(null)} className="min-h-11 text-sm text-tab">{c.restore}</button>}

      {matches.loading && <p className="py-10 text-center text-muted">{t.common.loading}</p>}
      {!matches.loading && matches.error && (
        <Notice tone="danger">
          {errorText(t, matches.error)}
          <button type="button" onClick={matches.reload} className="min-h-11 px-3 underline">{t.common.retry}</button>
        </Notice>
      )}

      <ul className="flex flex-col gap-3">
        {providers?.map((p) => (
          <li key={p.id}>
            <Link href={href(`/talk/p/${p.id}`)} onClick={() => pick(p.id)} className="glass flex gap-3 rounded-[24px] p-4">
              <Glyph text={p.glyph} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2">
                  <span className="text-[17px] font-semibold">{p.name}</span>
                  {p.qualification && (
                    <span className="flex items-center gap-0.5 text-[12px] text-accent">
                      <Icon name="check" size={14} />
                      {p.qualification.name}
                    </span>
                  )}
                </span>
                <span className="text-sm font-medium">{fmt(t.talk.price, { price: yen(p.price, locale), minutes: p.minutes })}</span>
                {p.trainingOn && <span className="text-[12px] text-soft">{fmt(t.talk.trained, { date: p.trainingOn })}</span>}
                <span className="flex flex-wrap gap-1 text-[12px] text-muted">
                  {p.languages.map((l) => (
                    <span key={l} className="rounded-full bg-[var(--chip-on)] px-2 py-0.5">
                      {t.langs[l]}
                    </span>
                  ))}
                  {p.modes.map((m) => (
                    <span key={m} className="rounded-full px-2 py-0.5 ring-1 ring-line">
                      {t.modes[m]}
                    </span>
                  ))}
                </span>
                <span className="text-[12px] text-soft">{p.directions.map((d) => t.directions[d]).join(" · ")}</span>
                {p.nextSlot && (
                  <span className="mt-1 text-[13px] font-medium text-tab">{fmt(t.talk.next, { time: formatSlot(p.nextSlot, locale) })}</span>
                )}
              </span>
              <Icon name="chevronRight" size={18} className="self-center text-soft" />
            </Link>
          </li>
        ))}
      </ul>

      {sales.data?.sales && offered && providers?.length === 0 && (
        <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-5 py-6 text-center">
          <p className="text-[14px] text-muted">{matches.data?.availability === "NO_PROVIDER" ? c.noProvider : c.noSlot}</p>
          {direction && <button type="button" className="min-h-11 text-sm text-tab" onClick={() => { setDirection(null); setWaitNote(null); }}>{c.all}</button>}
          {user ? (
            <button type="button" disabled={joining || waitlist.loading || waitlist.data?.some(currentWait)} onClick={joinWaitlist} className="btn-ghost glass-strong !min-h-11">
              <Icon name="bell" size={18} />
              {waitlist.data?.some(currentWait) ? t.talk.waitlistDone : t.talk.waitlist}
            </button>
          ) : (
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/talk?${params}${day ? "&day=" + day : ""}`)} className="btn-ghost glass-strong !min-h-11">
              {t.talk.loginFirst}
            </Link>
          )}
          <p className="text-[12px] leading-5 text-soft">{t.talk.waitlistHint}</p>
          <SmallStep area={direction} quick />
        </div>
      )}
      {waitNote && <p role="status" className="text-center text-[13px] text-tab">{waitNote}</p>}

      {waitlist.data && waitlist.data.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-[14px] font-semibold">{t.talk.waitlistMine}</h2>
          {waitlist.data.map((w) => (
            <div key={w.id} className="glass flex items-center gap-2 rounded-[18px] px-4 py-2 text-[13px]">
              <span className="flex-1">
                {w.providerName ? fmt(aftertalk[locale].onlyThis, { name: w.providerName }) : w.kind === "LISTENER" ? t.talk.listen : t.talk.counsel} · {t.langs[w.lang]}
                {w.mode && ` · ${t.modes[w.mode]}`}{w.direction && ` · ${t.directions[w.direction]}`} · {w.fromDate} – {w.toDate}
              </span>
              <button type="button" onClick={() => leaveWaitlist(w.id)} className="min-h-9 text-soft">
                {t.talk.waitlistCancel}
              </button>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
