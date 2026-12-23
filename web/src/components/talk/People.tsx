"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Glyph, Notice } from "@/components/ui";
import { aftertalk } from "@/i18n/aftertalk";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { errorText, formatSlot, type Booking, type Mode, type Person, type SessionLang, type WaitlistEntry } from "@/lib/talk";

/** 再约这一位：最近几个空档直接选，没有空档时可以只等这一位。已经约好的显示下一场 */
export function PersonNext({ person: p, onChanged }: { person: Person; onChanged: () => void }) {
  const { t, href, locale } = useI18n();
  const c = aftertalk[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await work();
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      // 时段被别人约走时，换成最新的空档
      onChanged();
      setBusy(false);
    }
  };

  const book = (slotId: number) => run(async () => {
    const b = await api<Booking>("/talk/bookings", {
      method: "POST", locale, body: { slotId, lang: p.lang, mode: p.mode, direction: p.direction, source: "RETURN" },
    });
    router.push(href(`/talk/book/${b.code}`));
  });
  const wait = () => run(() => api("/talk/waitlist/provider", { method: "POST", body: { providerId: p.card.id, lang: p.lang, mode: p.mode } }));
  const stop = () => run(() => api(`/talk/waitlist/${p.waitId}`, { method: "DELETE" }));

  const profile = (label: string) => (
    <Link
      href={href(`/talk/p/${p.card.id}`)}
      onClick={() => scratch.set("talkPick", { providerId: p.card.id, lang: p.lang, mode: p.mode, direction: p.direction, source: "RETURN" })}
      className="min-h-11 content-center self-start text-[14px] font-semibold text-tab"
    >
      {label}
    </Link>
  );

  return (
    <div className="flex flex-col gap-2">
      {p.next ? (
        <Link href={href(`/talk/bookings/${p.next.code}`)} className="min-h-11 content-center self-start text-[14px] font-semibold text-tab">
          {fmt(c.next, { time: formatSlot(p.next.startsAt, locale) })}
        </Link>
      ) : !p.available ? (
        <p className="text-[13px] leading-6 text-muted">{c.paused}</p>
      ) : p.slots.length > 0 ? (
        <>
          <p className="text-[13px] leading-6 text-muted">{fmt(c.sameWay, { lang: t.langs[p.lang], mode: t.modes[p.mode] })}</p>
          <div className="flex flex-wrap gap-2">
            {p.slots.map((s) => (
              <button key={s.id} type="button" disabled={busy} onClick={() => book(s.id)} className="glass-strong min-h-11 rounded-full px-4 text-[14px] font-medium">
                {formatSlot(s.startsAt, locale)}
              </button>
            ))}
          </div>
          {profile(c.other)}
        </>
      ) : p.card.nextSlot ? (
        <>
          <p className="text-[13px] leading-6 text-muted">{c.changed}</p>
          {profile(c.toPage)}
        </>
      ) : p.waitId ? (
        <>
          <p role="status" className="text-[13px] leading-6 text-muted">{c.waiting}</p>
          <button type="button" disabled={busy} onClick={stop} className="min-h-11 self-start text-[14px] text-muted">{c.stopWait}</button>
        </>
      ) : (
        <>
          <p className="text-[13px] leading-6 text-muted">{c.noFree}</p>
          <button type="button" disabled={busy} onClick={wait} className="btn-ghost glass-strong !min-h-11 self-start !px-5 !text-[14px]">{c.wait}</button>
        </>
      )}
      {err && <Notice tone="danger">{err}</Notice>}
    </div>
  );
}

/** 服务者主页没有空档时：登录后可以只等这一位 */
export function WaitFor({ providerId, lang, mode }: { providerId: number; lang: SessionLang; mode: Mode }) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const c = aftertalk[locale];
  const list = useApi<WaitlistEntry[]>(user ? "/talk/waitlist" : null, locale);
  const mine = list.data?.find((w) => w.providerId === providerId && w.lang === lang && w.mode === mode && w.status === "WAITING");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!user) {
    return (
      <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/talk/p/${providerId}`)} className="btn-ghost glass self-start !px-5 !text-[14px]">
        {c.waitLogin}
      </Link>
    );
  }
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await work();
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      list.reload();
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {mine ? (
        <>
          <p role="status" className="text-[13px] leading-6 text-muted">{c.waiting}</p>
          <button type="button" disabled={busy} onClick={() => run(() => api(`/talk/waitlist/${mine.id}`, { method: "DELETE" }))} className="min-h-11 self-start text-[14px] text-muted">{c.stopWait}</button>
        </>
      ) : (
        <button type="button" disabled={busy || !list.data} onClick={() => run(() => api("/talk/waitlist/provider", { method: "POST", body: { providerId, lang, mode } }))}
          className="btn-ghost glass self-start !px-5 !text-[14px]">
          {c.wait}
        </button>
      )}
      {err && <Notice tone="danger">{err}</Notice>}
    </div>
  );
}

const SHOWN = 2;

/** 找人页顶部：我谈过的人，最近谈过的在前。没有时整块不显示 */
export function People({ people, onChanged }: { people: Person[]; onChanged: () => void }) {
  const { href, locale } = useI18n();
  const c = aftertalk[locale];
  const [all, setAll] = useState(false);
  if (people.length === 0) return null;
  return (
    <section aria-labelledby="talk-people" className="flex flex-col gap-2">
      <h2 id="talk-people" className="serif px-1 text-[18px] font-semibold">{c.people}</h2>
      <ul className="flex flex-col gap-3">
        {(all ? people : people.slice(0, SHOWN)).map((p) => (
          <li key={p.card.id} className="glass flex flex-col gap-2 rounded-[24px] p-4">
            <Link
              href={href(`/talk/p/${p.card.id}`)}
              onClick={() => scratch.set("talkPick", { providerId: p.card.id, lang: p.lang, mode: p.mode, direction: p.direction, source: "RETURN" })}
              aria-disabled={!p.available}
              className={`flex items-center gap-3 ${p.available ? "" : "pointer-events-none"}`}
            >
              <Glyph text={p.card.glyph} size={44} />
              <span className="flex min-w-0 flex-col">
                <span className="text-[16px] font-semibold">{p.card.name}</span>
                <span className="text-[12px] leading-5 text-muted">{fmt(c.last, { date: formatDate(p.lastAt, locale), n: p.times })}</span>
              </span>
            </Link>
            <PersonNext person={p} onChanged={onChanged} />
          </li>
        ))}
      </ul>
      {!all && people.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="min-h-11 text-[14px] text-tab">{fmt(c.all, { n: people.length })}</button>
      )}
    </section>
  );
}
