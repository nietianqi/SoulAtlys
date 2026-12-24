"use client";
import { useDayApi } from "@/lib/dayApi";
import { Growth } from "@/components/divination/Growth";
import { CardReflection } from "@/components/divination/CardReflection";
import { DetailRows, Keywords } from "@/components/divination/Detail";

import { choices } from "@/i18n/choices";
import { reading } from "@/i18n/reading";
import { readingAngle, readingTheme } from "@/lib/reading";
import { ReadingSteps } from "@/components/tarot/ReadingSteps";
import { motion, useReducedMotion } from "motion/react";
import { useReducer } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { RelatedQuiz } from "@/components/divination/ResultExits";
import { TopBar } from "@/components/shell/TopBar";
import { DailyBridge } from "@/components/matter/DailyBridge";
import { SaveCard } from "@/components/tarot/SaveCard";
import { TarotCardBack, TarotCardFace } from "@/components/tarot/TarotCardFace";
import { FlipCard } from "@/components/divination/fx/FlipCard";
import { Halo } from "@/components/divination/fx/Halo";
import { Curtain } from "@/components/divination/fx/Shuffle";
import { fmt, useI18n } from "@/i18n/provider";
import { fitFontSize, isSameName } from "@/lib/divination";
import { useFresh } from "@/lib/fresh";
import { parse, scratch, useBrowserValue } from "@/lib/hooks";
import { features } from "@/lib/stage";
import { cardPath } from "@/lib/tarotCards";
import type { ShareDraft } from "@/lib/talk";
import type { DailyCard } from "@/lib/types";

export default function DailyResultPage() {
  const { t, href, locale } = useI18n();
  const [,refresh] = useReducer((n:number)=>n+1,0);
  const raw = useBrowserValue(() => scratch.raw("dailyTheme"));
  const theme = raw === undefined ? undefined : readingTheme(parse(raw));
  const focus = parse(useBrowserValue(() => scratch.raw("readingFocus")));
  const copy = reading[locale];
  const reduce = useReducedMotion();

  // 主题只改变提问和推荐的测评，同一天牌面不变（PRD T04-6）
  const path = theme === undefined ? null : `/tarot/daily${theme ? `?theme=${theme}` : ""}`;
  const { data, error, loading } = useDayApi<DailyCard>(path, locale);

  const fresh = useFresh(data?.date);
  const width = data && readingAngle(focus,data.date,data.card.code,data.theme) !== null ? 158 : 192;
  const angle = data ? readingAngle(focus,data.date,data.card.code,data.theme) : null;
  const compare = angle!==null && typeof focus==="object" && focus!==null && "compare" in focus && focus.compare===true;
  const paths = choices[locale];
  const prompt = angle===null ? null : (compare?paths:copy).prompts[data?.theme??"ANY"][angle];

  const writeDown = () => {
    if (!data) return;
    scratch.set("journalSource", {
      kind: "TAROT",
      label: `${t.draw.title} · ${data.card.roman} ${data.card.name}`,
      prompt: prompt ? [prompt.ask,data.question,prompt.act].join("\n") : data.question,
    });
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(70%_60%_at_50%_30%,rgba(120,136,230,0.28),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_30%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={t.result.title} backHref={href("/explore#tarot")} />

      {loading && <p className="mt-24 text-center text-muted">{t.common.loading}</p>}

      {error && (
        <div className="mx-5 mt-16 flex flex-col items-center gap-4 text-center">
          <p className="text-muted">{error.code === "NOT_DRAWN" ? t.result.notDrawn : t.common.error}</p>
          <Link href={href("/tarot/daily")} className="btn-primary">
            {t.result.goDraw}
          </Link>
        </div>
      )}

      {data && (
        <div className="relative flex flex-1 flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          {prompt&&<div className="w-full text-tab"><ReadingSteps step={2}/></div>}
          {compare&&<div className="glass flex w-full rounded-full p-1" role="group" aria-label={paths.title}>
            {paths.angles.map((label,i)=><button key={label} aria-pressed={angle===i}
              className="min-h-11 flex-1 rounded-full text-sm aria-pressed:bg-[var(--chip-on)] aria-pressed:text-tab"
              onClick={()=>{scratch.set("readingFocus",{date:data.date,code:data.card.code,theme:data.theme,angle:i,compare:true});refresh()}}
              >{label}</button>)}
          </div>}
          {prompt&&<p className="text-center text-sm leading-6 text-muted">{copy.question} · {prompt.ask}</p>}
          <span className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[12px] text-muted ring-1 ring-[var(--glass-border)]">
            {t.common.entertainment}
          </span>

          {fresh && <Curtain />}
          <motion.div
            key={"face-" + data.date + data.card.code}
            className="relative isolate"
            initial={reduce||fresh?false:{ rotateY: 90, opacity: 0, y: 16 }}
            animate={{ rotateY: 0, opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ perspective: 900 }}
          >
            <Halo className={width < 192 ? "!w-[268px]" : ""} />
            <motion.div animate={reduce?undefined:{ y: [0, -5, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
              <FlipCard open live={fresh} delay={0.45} front={<TarotCardFace card={data.card} width={width} />} back={<TarotCardBack width={width} />} />
            </motion.div>
          </motion.div>

          <motion.div className="flex flex-col items-center gap-1" initial={fresh&&!reduce?{ opacity: 0, y: 12 }:false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 1.15 }}>
            <h2
              className="serif text-center font-bold leading-tight tracking-[0.12em]"
              style={{ fontSize: fitFontSize(data.card.name, 330, 40, 24, 0.12) }}
            >
              {data.card.name}
            </h2>
            {!isSameName(data.card.name, data.card.nameEn) && (
              <p className="flex items-center gap-3 text-[13px] tracking-[0.3em] text-muted">
                <span className="h-px w-8 bg-current opacity-50" />
                {data.card.nameEn.toUpperCase()}
                <span className="h-px w-8 bg-current opacity-50" />
              </p>
            )}
            <p className="mt-1 text-[12px] text-soft">
              {t.result.upright} · {t.result.sameCard}
            </p>
          </motion.div>

          <section className="w-full text-center">
            <h3 className="text-sm font-semibold text-tab">{copy.meaning} · {data.card.keyword}</h3>
            <p className="serif mb-3 mt-1 text-center text-[19px] font-semibold leading-8">{data.card.meaning}</p>
            <Keywords words={data.card.keywords} />
          </section>

          {data.reading && data.theme && <section aria-labelledby="theme-reading" className="glass-strong w-full rounded-[24px] px-5 py-4">
            <h3 id="theme-reading" className="text-sm font-semibold text-tab">{fmt(t.divination.card.theme, { theme: t.themes[data.theme] })}</h3>
            <p className="mt-1.5 text-[16px] leading-7">{data.reading}</p>
          </section>}

          <section aria-labelledby="think" className="glass w-full rounded-[24px] px-5 py-4">
            <h3 id="think" className="flex items-center gap-2 text-[15px] font-semibold">
              <Icon name="sparkle" size={14} className="text-accent" />
              {t.result.think}
              {data.theme && <span className="text-[12px] font-normal text-soft">· {t.themes[data.theme]}</span>}
            </h3>
            <p className="mt-1.5 text-[16px] leading-7">{data.question}</p>
          </section>

          {prompt&&<section className="glass-strong w-full rounded-[24px] px-5 py-4">
            <h3 className="text-sm font-semibold text-tab">{copy.action}</h3>
            <p className="mt-1.5 leading-7">{prompt.act}</p>
          </section>}
          <section className="glass w-full rounded-[24px] px-5 py-4">
            <DetailRows rows={[
              [t.divination.card.scene, data.card.scene],
              [t.divination.card.watch, data.card.watch],
              // 选过角度时上面已经有对应的行动，不再给第二个
              [t.divination.card.act, prompt ? null : data.card.act],
            ]} />
            <Link href={href(cardPath(data.card.code))} className="mt-2 flex min-h-11 items-center gap-1 text-[14px] font-medium text-tab">
              {t.result.cardPage}
              <Icon name="chevronRight" size={16} />
            </Link>
          </section>
          <DailyBridge card={data.card.code} />
          <SaveCard key={data.date + data.card.code} draw={data} />
          {features.membership && <Growth key={"growth-" + data.card.code} card={data.card.code}/>}
          <CardReflection key={"reflect-" + data.card.code} name={data.card.nameEn} />
          <RelatedQuiz recommendation={data.recommendation} />

          <div className="grid w-full grid-cols-[1fr_1.5fr] gap-3">
            <Link href={href("/tarot/daily")} className="btn-ghost glass !px-3">
              <Icon name="refresh" size={18} />
              {prompt?copy.change:t.result.changeTheme}
            </Link>
            <Link href={href("/journal/new")} onClick={writeDown} className="btn-primary !px-3 !text-base">
              <Icon name="pen" size={18} />
              {t.result.writeFeeling}
            </Link>
          </div>

          <div className="flex w-full items-center justify-center gap-6 text-[14px]">
            {features.community && (
              <Link
                href={href("/community/new?attach=TAROT")}
                onClick={() =>
                  scratch.set("communityCard", { kind: "TAROT", theme: data.theme, label: `${data.card.roman} ${data.card.name}` } satisfies ShareDraft)
                }
                className="min-h-11 content-center text-muted"
              >
                {t.result.share}
              </Link>
            )}
            <Link href={href("/help")} className="min-h-11 content-center text-danger">
              {t.common.help}
            </Link>
          </div>
          <p className="text-center text-[12px] leading-5 text-soft">{t.result.note}</p>
        </div>
      )}
    </main>
  );
}
