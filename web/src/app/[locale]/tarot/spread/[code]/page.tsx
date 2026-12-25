"use client";

import { useReducedMotion } from "@/lib/reducedMotion";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Growth } from "@/components/divination/Growth";
import { ResultExits } from "@/components/divination/ResultExits";
import { Curtain, Ritual, SHUFFLE } from "@/components/divination/fx/Shuffle";
import { HelpResources } from "@/components/HelpResources";
import { TopBar } from "@/components/shell/TopBar";
import { SpreadBoard, spreadPrompt } from "@/components/tarot/SpreadBoard";
import { Unlock } from "@/components/unlock/Unlock";
import { scenes } from "@/i18n/scenes";
import { spreads } from "@/i18n/spreads";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import { loadCard, sleep } from "@/lib/fresh";
import { formatDate, scratch } from "@/lib/hooks";
import { dayLabel } from "@/lib/matter";
import { useSession } from "@/lib/session";
import { askedBefore, nextStart, SPREAD_QUESTION, spreadPath, type PastSpread, type SpreadView } from "@/lib/spread";
import { features } from "@/lib/stage";
import { spreadGuide } from "@/lib/tarotCards";
import { errorText } from "@/lib/talk";
import { offerPath, type Offer } from "@/lib/unlock";

export default function SpreadPage() {
  const { code } = useParams<{ code: string }>();
  const { user } = useSession();
  // 换牌阵、换账号时重新开始，不留上一个人写的问题
  return <Spread key={code + ":" + user?.id} code={code} />;
}

function Spread({ code }: { code: string }) {
  const { t, href, locale } = useI18n();
  const c = spreads[locale];
  const { user } = useSession();
  const reduce = useReducedMotion();
  const result = useDayApi<SpreadView>(`/tarot/spreads/${encodeURIComponent(code)}`, locale);
  const offer = useDayApi<Offer>(features.membership ? offerPath("SPREAD") : null, locale);
  const past = useDayApi<PastSpread[]>(user ? "/tarot/draws" : null, locale);
  const [unlocked, celebrate] = useState(false);
  const [deck, setDeck] = useState<"FULL" | "MAJOR">("FULL");
  const [reversals, setReversals] = useState(true);
  const [question, write] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState<string | null>(null);
  const [crisis, help] = useState(false);
  const [round, next] = useState(0);
  const [now] = useState(() => Date.now());
  const top = useRef<HTMLDivElement>(null);
  const view = result.data;

  useEffect(() => {
    const brought = scratch.get<string>(SPREAD_QUESTION);
    if (!brought) return;
    scratch.remove(SPREAD_QUESTION);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 只在打开时读一次浏览器里的内容
    write(String(brought).slice(0, 200));
  }, []);

  async function draw() {
    if (busy) return;
    wait(true);
    fail(null);
    try {
      const [drawn] = await Promise.all([
        api<SpreadView>(`/tarot/spreads/${encodeURIComponent(code)}`, { method: "POST", locale, body: { deck, reversals, question } }),
        !reduce && sleep(SHUFFLE),
      ]);
      if (!reduce) await Promise.all(drawn.places.map((p) => loadCard(p.card.number)));
      result.setData(drawn);
      next(round + 1);
      celebrate(false);
      window.scrollTo(0, 0);
      offer.reload();
    } catch (e) {
      if (e instanceof ApiError && e.code === "HELP") return help(true);
      fail(errorText(t, e));
      if (e instanceof ApiError && ["UNLOCK_REQUIRED", "SPREAD_USED"].includes(e.code)) {
        result.reload();
        offer.reload();
      }
    } finally {
      wait(false);
    }
  }

  if (crisis) {
    // 只显示求助资源，没有抽牌和付费入口
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.help.title} backHref={href("/")} />
        <div className="flex flex-col gap-4 px-5 pb-8">
          <h2 className="serif text-[22px] font-bold">{t.journal.crisis}</h2>
          <p className="text-[15px] leading-7 text-muted">{scenes[locale].crisis}</p>
          <HelpResources />
        </div>
      </main>
    );
  }

  const before = view?.sample && view.eligible && past.data ? askedBefore(past.data, view, question, now) : null;
  // 年度牌阵跨两个年份，要写上哪一年
  const label = (day: string) => dayLabel(day, locale, view?.period === "YEAR");
  const span = view && (view.period === "DAY" ? label(view.start) : `${label(view.start)} – ${label(view.end)}`);
  const choice = (on: boolean, name: string, pick: () => void) => (
    <button key={name} type="button" role="radio" aria-checked={on} onClick={pick}
      className={`glass min-h-11 flex-1 rounded-2xl px-3 py-2 text-[14px] ${on ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}>{name}</button>
  );

  return (
    <main className="relative min-h-dvh overflow-x-clip pb-10">
      {busy && !reduce && <Ritual label={t.lenormand.drawing} />}
      {round > 0 && !busy && !reduce && <Curtain key={round} />}
      <TopBar title={view?.title ?? c.title} backHref={href("/tarot/spread")} />
      <div ref={top} className="flex scroll-mt-20 flex-col gap-4 px-4">
        {result.loading ? <p className="text-center text-muted">{t.common.loading}</p> : !view ? <button type="button" className="btn-ghost glass" onClick={result.reload}>{t.common.retry}</button> : <>
          <p className="px-1 text-center text-sm leading-6 text-muted">
            {view.lead}{" "}
            <Link href={href(spreadGuide(code))} className="inline-block py-1 text-tab underline">{c.howTo}</Link>
          </p>
          {/* 付费或看广告之前就说清楚包括哪几个月 */}
          {view.sample && !view.next && view.period === "YEAR" && <p className="px-1 text-center text-sm leading-6">{fmt(c.covers, { span: span ?? "", date: label(nextStart(view.end)) })}</p>}
          {view.sample && view.eligible && <section className="glass flex flex-col gap-4 rounded-[26px] p-5">
            {unlocked && <p role="status" className="text-sm text-accent">{c.unlocked}</p>}
            <label className="flex flex-col gap-2">
              <span className="text-[14px] font-semibold">{c.ask}</span>
              <textarea value={question} onChange={(e) => write(e.target.value)} maxLength={200} rows={2}
                placeholder={view.code === "CHOICE" ? c.choiceExample : c.askExample} className="field resize-none rounded-[20px] text-[16px] leading-7" />
              <span className="text-[12px] leading-5 text-soft">{c.askHint}</span>
            </label>
            <div role="radiogroup" aria-label={c.deck} className="flex gap-2">
              {choice(deck === "FULL", c.full, () => setDeck("FULL"))}
              {choice(deck === "MAJOR", c.majors, () => setDeck("MAJOR"))}
            </div>
            <div className="flex flex-col gap-2">
              <div role="radiogroup" aria-label={c.reversed} className="flex gap-2">
                {choice(reversals, c.reversals, () => setReversals(true))}
                {choice(!reversals, c.upright, () => setReversals(false))}
              </div>
              <span className="text-[12px] leading-5 text-soft">{c.reversalHint}</span>
            </div>
            {before && <p className="glass-strong rounded-2xl px-4 py-3 text-sm leading-6">
              {fmt(before.repeated ? c.repeated : c.asked, { date: formatDate(before.past.createdAt, locale) })}{" "}
              <Link className="text-tab underline" href={href(`/tarot/spread/history/${before.past.id}`)}>{c.look}</Link>
            </p>}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button type="button" className="btn-primary" disabled={busy} onClick={draw}>{c.draw}</button>
          </section>}
          {view.next && <p role="status" className="glass rounded-[22px] px-5 py-4 text-center text-[15px] leading-7">{fmt(c.removed, { date: label(view.next) })}</p>}
          <h2 className="serif text-center text-lg text-accent">{view.sample ? c.sample : span}</h2>
          {view.question && <p className="px-2 text-center text-[15px] leading-7">{fmt(c.yours, { q: view.question })}</p>}
          <SpreadBoard key={`${view.id ?? "sample"}:${round}`} view={view} dealt={round > 0} shown={view.id !== null && round === 0} busy={busy}>
            {!view.sample && <>
              {view.id !== null && <Growth draw={view.id} back={spreadPath(code)} />}
              <p className="text-center text-sm text-muted">{fmt(c.next, { date: label(nextStart(view.end)) })}</p>
              <ResultExits recommendation={null} note={c.kept} journal={{ kind: "SPREAD", label: `${view.title} · ${span}`, prompt: spreadPrompt(view, c.reversed) }} />
            </>}
          </SpreadBoard>
          {view.sample && !view.eligible && !view.next && offer.data?.state === "LOCKED" && <Unlock offer={offer.data} back={spreadPath(code)}
            reload={() => { offer.reload(); result.reload(); }}
            update={(o) => {
              offer.setData(o);
              result.reload();
              celebrate(true);
              top.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
            }} />}
        </>}
        <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
      </div>
    </main>
  );
}
