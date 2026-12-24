"use client";
import { useDayApi } from "@/lib/dayApi";
import { discovery } from "@/i18n/discovery";

import { useQuery } from "@/lib/talk";
import { reading } from "@/i18n/reading";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import { StarField } from "@/components/art/StarField";
import { Halo } from "@/components/divination/fx/Halo";
import { Sparks } from "@/components/divination/fx/Sparks";
import { ResultExits } from "@/components/divination/ResultExits";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Folded } from "@/components/tools/GuideFold";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { sleep } from "@/lib/fresh";

import type { DailyLot } from "@/lib/types";

/**
 * 今日一签（PRD F04 第二批·抽签类）：每天一支原创签，签号由服务端按东京日期决定，同一天重开不变。
 * 签文不分吉凶、不用神佛名号、不收费，也不出售重抽。
 */
export function Lot({ children }: { children?: ReactNode }) {
  const { t, href, locale } = useI18n();
  const d = discovery[locale];
  const query = useQuery();
  const copy = reading[locale];
  const reduce = useReducedMotion();
  const [focus,focusOn] = useState(0);
  const [chosen,choose] = useState<number>();
  const [sealed,seal] = useState<string|null>(null);
  const [mode,change] = useState<boolean>();
  const love = mode ?? (query?.get("love")==="1");
  const today = useDayApi<DailyLot>("/lots/daily", locale);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scope, animate] = useAnimate();
  // 摇签时签子跳动，摇完跳出一支
  const [out, rise] = useState(false);
  const [unrolled, unroll] = useState(false);

  const notDrawn = today.error?.code === "NOT_DRAWN";

  const draw = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const request = api<DailyLot>("/lots/daily", { method: "POST", locale });
      // 按时间等，不等动画：离开页面时动画会被停掉，等它就再也不会往下走
      if (!reduce) animate(scope.current, { rotate: [0, -14, 12, -12, 10, -8, 5, 0], y: [0, -8, 0, -8, 0, -4, 0, 0] }, { duration: 1.2, ease: "easeInOut" });
      const [drawn] = await Promise.all([request, !reduce && sleep(1.2)]);
      if (!reduce) {
        rise(true);
        await sleep(0.85);
      }
      seal(drawn.date);
      today.setData(drawn);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
      rise(false);
    }
  };

  const data = today.data;
  const requested = query?.get("scene");
  const scene = chosen ?? (requested && /^[0-3]$/.test(requested) ? Number(requested) : 0);
  const rows = data ? [[t.lot.wish,data.lot.wish],[t.lot.people,data.lot.people],[t.lot.work,data.lot.work]] : [];
  const topic = love ? d.scenes[scene] : copy.topics[focus];
  const title = love ? d.koi : d.lot;

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="sky-band absolute inset-x-0 top-0 h-[440px] bg-[linear-gradient(180deg,var(--hero-from)_0%,var(--hero-to)_70%,transparent_100%)]" />
      <StarField count={140} className="h-[440px]" />
      <TopBar title={title} backHref={href("/explore#tarot")} onDark />
      <div className="relative mx-5 flex rounded-full bg-white/10 p-1 text-white">
        {[d.lot,d.koi].map((name,i)=><button key={name} disabled={busy} aria-pressed={love===!!i} className="min-h-11 flex-1 rounded-full aria-pressed:bg-white/25" onClick={()=>change(!!i)}>{name}</button>)}
      </div>
      <p className="relative mt-2 text-center text-xs text-[var(--hero-muted)]">{d.same}</p>

      <fieldset disabled={busy} className="relative z-10 mx-5 mt-4 text-white">
        <legend className="mx-auto mb-2 text-sm">{copy.lotFocus}</legend>
        <div className="flex gap-1.5">{(love?d.scenes:copy.topics).map((name,i)=>
          <button key={name} aria-pressed={i===(love?scene:focus)} onClick={()=>love?choose(i):focusOn(i)}
            className="min-h-11 min-w-0 flex-auto rounded-2xl border border-white/25 px-1 text-sm aria-pressed:bg-amber-100 aria-pressed:text-indigo-950 [overflow-wrap:anywhere]">{name}</button>)}</div>
      </fieldset>

      {today.loading && !data && <p className="relative mt-24 text-center text-[var(--hero-muted)]">{t.common.loading}</p>}

      {today.error && !notDrawn && (
        <div className="relative mx-5 mt-24 flex flex-col items-center gap-4 text-center">
          <p className="text-[var(--hero-muted)]">{t.common.error}</p>
          <button type="button" onClick={today.reload} className="btn-primary">
            {t.common.retry}
          </button>
        </div>
      )}

      {notDrawn && !data && (
        <div className="relative z-10 flex flex-1 flex-col px-5">
          <p className="mt-8 whitespace-pre-line text-center text-[15px] leading-7 text-[var(--hero-muted)]">{t.lot.lead}</p>
          <div className="relative isolate mx-auto mt-16 flex justify-center">
            <Halo casting={busy} />
            <motion.div ref={scope} style={{ originY: 1 }} initial={reduce?false:{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <LotBox shaking={busy && !out && !reduce} out={out} />
            </motion.div>
          </div>
          <div className="mt-auto flex flex-col items-center gap-3 pb-[max(24px,env(safe-area-inset-bottom))] pt-14">
            {failed && (
              <p role="alert" className="text-sm text-danger">
                {t.common.error}
              </p>
            )}
            <button type="button" onClick={draw} disabled={busy} className="btn-primary w-full max-w-[340px]">
              {busy ? t.lot.drawing : t.lot.draw}
            </button>
            <p className="flex items-center gap-1.5 text-center text-[12px] text-muted">
              <Icon name="sparkle" size={12} className="shrink-0 text-accent" />
              {t.lot.noRank}
            </p>
          </div>
        </div>
      )}

      {data && sealed===data.date && <section className="relative mx-6 mt-8 flex flex-col items-center gap-5 text-center">
        <p className="text-white">{copy.ready} · {topic}</p>
        <div className="relative isolate my-10">
        <Halo />
        <motion.button initial={reduce?false:{ y: -46, scale: 0.5, rotate: -10 }} animate={{ y: 0, scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 170, damping: 15 }}
          onClick={()=>{seal(null);unroll(true)}} className="flex w-40 flex-col items-center gap-6 rounded-lg border-4 border-double border-[#bf8359] bg-[#fff6df] px-3 py-8 text-[#84382b] shadow-xl">
          <Icon name="sparkle" size={28}/>
          <span className="serif text-xl">{fmt(t.lot.number,{n:data.lot.number})}</span>
          <span className="rounded-full bg-[#933e35] px-4 py-3 text-sm text-white">{copy.unfold}</span>
        </motion.button>
        </div>
      </section>}
      {data && sealed!==data.date && (
        <div className="relative z-10 flex flex-1 flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <span className="mt-2 rounded-full bg-white/15 px-3 py-1 text-[12px] text-[var(--hero-muted)] ring-1 ring-white/25">
            {t.common.entertainment}
          </span>

          {unrolled && <div className="relative h-0 w-full"><Sparks delay={0.15} /></div>}
          <motion.article
            initial={reduce?false:unrolled?{ clipPath: "inset(0 0 94% 0 round 28px)" }:{ opacity: 0, y: 28 }}
            animate={unrolled?{ clipPath: "inset(0 0 0% 0 round 28px)", transitionEnd: { clipPath: "none" } }:{ opacity: 1, y: 0 }}
            transition={{ duration: unrolled ? 1 : 0.7, ease: [0.3, 0.7, 0.2, 1] }}
            className="glass-strong relative w-full overflow-hidden rounded-[28px] px-6 pb-6 pt-5 text-center"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,#d9b878,#f3dfaa,#d9b878)]" />
            <p className="text-[13px] tracking-[0.2em] text-muted">{fmt(t.lot.number, { n: data.lot.number })}</p>
            <h2 className="serif mt-1 text-[34px] font-bold tracking-[0.12em]">{data.lot.term}</h2>
            <p className="serif mx-auto mt-3 max-w-[300px] whitespace-pre-line text-[17px] leading-8">{data.lot.verse}</p>
            <h3 className="mt-4 text-[13px] text-accent">{t.lot.reading}</h3>
            <p className="mt-1 text-left text-[15px] leading-7">{data.lot.reading}</p>
          </motion.article>

          <dl className="glass flex w-full flex-col divide-y divide-[var(--glass-border)] rounded-[24px] px-5">
            <Row label={copy.focus+" · "+topic} body={love?d.questions[scene]:rows[focus][1]} accent/>
            {love ? <><Row label={t.lot.love} body={data.lot.love}/><Row label={t.lot.people} body={data.lot.people}/></> : <>
              {rows.map(([label,body],i)=>i!==focus&&<Row key={label} label={label} body={body}/>)}
              <Row label={t.lot.love} body={data.lot.love}/>
              <Row label={t.lot.outing} body={data.lot.outing}/>
              <Row label={t.lot.lost} body={data.lot.lost}/>
            </>}
            <Row label={t.lot.step} body={love ? d.steps[scene] : data.lot.step} accent />
          </dl>

          <p className="text-center text-[12px] leading-5 text-soft">
            {t.lot.noRank}
            <br />
            {t.lot.sameToday}
          </p>

          <ResultExits
            recommendation={data.recommendation}
            journal={{ kind: "LOT", label: `${title} · ${topic} · ${data.lot.term}`, prompt: love ? d.questions[scene] : rows[focus][1]+"\n"+data.lot.step }}
          />
        </div>
      )}
      <Folded value={!!data}>{children}</Folded>
    </main>
  );
}

function Row({ label, body, accent = false }: { label: string; body: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-1 py-3.5">
      <dt className={`flex items-center gap-1.5 text-[13px] ${accent ? "text-accent" : "text-muted"}`}>
        {accent && <Icon name="sparkle" size={12} />}
        {label}
      </dt>
      <dd className="text-[15px] leading-7">{body}</dd>
    </div>
  );
}

/** 签筒：摇动时签子各自跳动，摇完跳出一支 */
function LotBox({ shaking, out }: { shaking: boolean; out: boolean }) {
  return (
    <div aria-hidden="true" className="relative h-[200px] w-[132px]">
      {[-16, -6, 4, 13].map((x, i) => (
        <span
          key={x}
          className="absolute bottom-[96px] left-1/2"
          style={{ transform: `translateX(${x}px) rotate(${(x / 16) * 9}deg)`, transformOrigin: "bottom" }}
        >
          <motion.span
            className="block w-2.5 rounded-t-full bg-[linear-gradient(180deg,#f6e7c1,#d9b878)] shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
            style={{ height: 70 + (i % 2) * 18 }}
            animate={shaking ? { y: [0, -12 - i * 3, 3, 0] } : { y: out && i === 2 ? -66 : 0, scale: out && i === 2 ? 1.25 : 1 }}
            transition={shaking ? { duration: 0.24 + i * 0.03, repeat: Infinity } : { type: "spring", stiffness: 190, damping: 13 }}
          />
        </span>
      ))}
      {out && <Sparks className="!top-0" />}
      <span className="absolute bottom-0 left-1/2 h-[112px] w-[104px] -translate-x-1/2 rounded-b-[28px] rounded-t-[14px] bg-[linear-gradient(160deg,#3b2f6b,#1d1840)] shadow-[0_18px_40px_rgba(10,10,40,0.45)] ring-2 ring-[#d9b878]/70" />
      <span className="absolute bottom-[42px] left-1/2 -translate-x-1/2 text-[#f3dfaa]">
        <Icon name="sparkle" size={22} />
      </span>
    </div>
  );
}
