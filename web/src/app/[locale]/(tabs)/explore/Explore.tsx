"use client";
import { growth } from "@/i18n/growth";
import { unlock } from "@/i18n/unlock";
import { discovery } from "@/i18n/discovery";
import { spreads } from "@/i18n/spreads";

import { stars } from "@/i18n/stars";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemedArt } from "@/components/art/ThemedArt";
import type { Game } from "@/components/tarot/Divination";
import { Arrow, Icon } from "@/components/icons";
import { japanCopy } from "@/i18n/japan";
import { PairEntry } from "@/components/pair/PairEntry";
import { fmt, useI18n } from "@/i18n/provider";
import { scratch, useApi } from "@/lib/hooks";
import { features } from "@/lib/stage";
import type { QuizSummary } from "@/lib/types";

// 占卜和测评两栏点开才显示，脚本等首屏出来、浏览器空下来再取，点的时候已经在了
const shelf = () => import("@/components/AssessmentShelf");
const games = () => import("@/components/tarot/Divination");
const AssessmentShelf = dynamic(() => shelf().then((m) => m.AssessmentShelf), { ssr: false });
const Divination = dynamic(() => games().then((m) => m.Divination), { ssr: false });

type Tab = "rec" | "tarot" | "assess";
const tabs: Tab[] = ["rec", "tarot", "assess"];

export function Explore() {
  const { t, href, locale } = useI18n();
  const s = stars[locale];
  const d = discovery[locale];
  const [tab, setTab] = useState<Tab>("rec");
  // 只看占卜时不用取测评
  const quizzes = useApi<QuizSummary[]>(tab === "tarot" ? null : "/quizzes", locale);

  // 首页快捷入口用 #tarot、#assess 直接打开对应分栏
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      if (tabs.includes(h as Tab)) setTab(h as Tab);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    const later = window.setTimeout(() => void Promise.all([shelf(), games()]).catch(() => undefined), 1500);
    return () => window.clearTimeout(later);
  }, []);

  const select = (next: Tab) => {
    setTab(next);
    history.replaceState(history.state, "", `#${next}`);
    window.scrollTo(0,0);
  };

  const open = (quizzes.data ?? []).filter((q) => q.open);

  // 占卜按一级分类列出已开放的玩法（PRD F04“占卜分类与开放顺序”）；塔罗牌阵属于 M4，开放前不显示，实际抽取由服务端校验
  const allCategories: { key: keyof typeof t.explore.categories; batch2?: boolean; games: Game[] }[] = [
    {
      key: "cards",
      games: [
        { path: "/tarot/daily", title: t.draw.title, desc: t.explore.dailyDesc, freq: t.explore.oncePerDay, art: "icon-tarot" },
        ...(features.membership ? [{ path: "/tarot/spread", title: spreads[locale].title, desc: spreads[locale].short, freq: unlock[locale].tag, icon: "cards" } satisfies Game,
          { path: "/tarot/spread/history", title: spreads[locale].archive, desc: spreads[locale].archiveLead, freq: t.common.free, icon: "calendar" } satisfies Game] : []),
        { path: "/tarot/guide", title: s.guide, desc: s.desc, freq: t.common.free, icon: "book" },
        { path: "/tarot/calendar", title: s.calendar, desc: s.calDesc, freq: t.common.free, icon: "calendar" },
        { path: "/lenormand", title: t.lenormand.title, desc: t.lenormand.desc, freq: t.explore.oncePerDay, icon: "cards" },
      ],
    },
    // 第二批（M2 起）：今日一签（抽签类）和星座配对（缘分类）
    { key: "lots", batch2: true, games: [{ path: "/lot", title: d.lot, desc: t.lot.desc, freq: t.explore.oncePerDay, icon: "lot" }] },
    { key: "astro", games: [{ path: "/zodiac", title: t.zodiac.title, desc: t.zodiac.desc, freq: t.explore.unlimited, icon: "orbit" },
      { path: "/sky", title: t.sky.today, desc: t.sky.todayDesc, freq: t.common.free, icon: "moon" },
      { path: "/sky/retrograde", title: t.sky.retro, desc: t.sky.retroDesc, freq: t.common.free, icon: "refresh" },
      { path: "/outlook", title: d.forecast, desc: d.editorial, freq: t.common.free, icon: "calendar" },
      { path: "/chart", title: d.chart, desc: growth[locale].note, freq: t.explore.unlimited, icon: "orbit" },
      { path: "/astro-dice", title: s.dice, desc: s.diceDesc, freq: t.explore.unlimited, icon: "sparkle" }] },
    { key: "match", batch2: true, games: [{ path: "/love", title: d.love, desc: d.scenes.join(" · "), freq: t.common.free, icon: "heart" },
      { path: "/lot?love=1", title: d.koi, desc: d.same, freq: t.explore.oncePerDay, icon: "lot" },
      { path: "/match", title: t.match.title, desc: t.match.desc, freq: t.explore.unlimited, icon: "pair" }] },
    { key: "numbers", games: [{ path: "/numerology", title: t.numerology.title, desc: t.numerology.desc, freq: t.explore.unlimited, icon: "hash" }] },
    {
      key: "fun",
      games: [
        { path: "/answer-book", title: t.answerBook.title, desc: t.explore.answerDesc, freq: t.explore.thricePerDay, icon: "book" },
        { path: "/wheel", title: t.wheel.title, desc: t.wheel.desc, freq: t.explore.unlimited, icon: "wheel" },
      ],
    },
  ];
  const categories = allCategories.filter((c) => !c.batch2 || features.divinationBatch2);

  const tarotItems = <Divination games={categories.flatMap(c => c.games)} />;

  const quizItems = (
    <>
      {quizzes.loading && <p className="px-1 text-sm text-muted">{t.common.loading}</p>}
      {quizzes.error && (
        <button type="button" onClick={quizzes.reload} className="glass min-h-12 rounded-2xl text-sm">
          {t.common.error} {t.common.retry}
        </button>
      )}
      {open.map((q) => (
        <Link key={q.slug} href={href(`/quiz/${q.slug}`)} className="glass flex items-center gap-3 rounded-[24px] p-3 pr-4">
          <span className="serif flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--chip-on)] text-[26px] font-bold text-accent">
            {q.glyph}
          </span>
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-[16px] font-semibold">{q.title}</span>
            <span className="text-[13px] text-muted">
              {q.direction} · {q.topic}
            </span>
            <span className="text-[12px] text-soft">
              {fmt(t.common.questions, { n: q.questionCount })} · {fmt(t.common.minutes, { n: q.minutes })} · {t.common.free}
            </span>
          </span>
          <Icon name="chevronRight" size={18} className="text-soft" />
        </Link>
      ))}
      <p className="px-1 text-[12px] leading-5 text-soft">{t.explore.assessNote}</p>
    </>
  );

  return (
    <main className="explore-view flex flex-col gap-4 px-4 pt-[max(20px,env(safe-area-inset-top))]">
      <h1 className="serif px-1 text-[30px] font-bold">{t.explore.title}</h1>
      <div role="tablist" aria-label={t.explore.title} className="glass grid grid-cols-[repeat(3,auto)] rounded-full p-1">
        {tabs.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => select(key)}
            className={`min-h-10 rounded-full text-[15px] transition ${tab === key ? "glass-strong font-semibold text-tab" : "text-muted"}`}
          >
            {t.explore[key]}
          </button>
        ))}
      </div>

      <section data-panel={tab} role="tabpanel" className="flex flex-col gap-3">
        {tab === "rec" && (
          <>
            <Link href={href("/tarot/daily")} className="glass relative flex min-h-[140px] overflow-hidden rounded-[28px]">
              <span className="relative z-10 flex flex-col justify-center gap-2 pl-6">
                <span className="serif text-[24px] font-bold">{t.draw.title}</span>
                <span className="max-w-[150px] text-[13px] text-muted">{t.explore.dailyDesc}</span>
              </span>
              <span className="absolute -right-1 bottom-0 top-0 flex w-[210px] items-center">
                <ThemedArt name="banner-cards" width={210} height={138} className="feather-left h-auto w-full" />
              </span>
            </Link>
            <div className="grid grid-cols-2 gap-3">
              {([["/tarot/guide", s.guide, "book"], ["/astro-dice", s.dice, "orbit"]] as const).map(([path, name, icon]) =>
                <Link key={path} href={href(path)} className="glass flex min-h-14 items-center justify-center gap-2 rounded-[20px] px-2 text-center text-sm font-semibold">
                  <Icon name={icon} size={20} className="shrink-0 text-accent" />{name}
                </Link>)}
            </div>
            {/* 恋爱是日本占卜里最常见的主题：感情主题的每日一牌和星座配对放在一起，随第二批在 M2 起显示 */}
            {features.divinationBatch2 && (
              <section aria-labelledby="love" className="glass flex flex-col gap-3 rounded-[24px] px-4 py-3.5">
                <h2 id="love" className="flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--chip-on)] text-accent">
                    <Icon name="heart" size={20} />
                  </span>
                  <span className="flex flex-col">
                    <Link className="flex min-h-8 items-center text-[16px] font-semibold" href={href("/love")}>{d.love}<Arrow /></Link>
                    <span className="text-[12px] leading-5 text-muted">{t.explore.love.desc}</span>
                  </span>
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={href("/tarot/daily")}
                    onClick={() => scratch.set("dailyTheme", "LOVE")}
                    className="glass-strong flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-center text-[14px] font-semibold"
                  >
                    <Icon name="cards" size={16} className="shrink-0 text-accent" />
                    <span className="leading-tight">{t.explore.love.daily}</span>
                  </Link>
                  <Link
                    href={href("/match")}
                    className="glass-strong flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-center text-[14px] font-semibold"
                  >
                    <Icon name="pair" size={16} className="shrink-0 text-accent" />
                    <span className="leading-tight">{t.explore.love.match}</span>
                  </Link>
                </div>
              </section>
            )}
            <div className="rec-heading">
              <h2>{t.explore.tarot}</h2>
              <button onClick={()=>select("tarot")}>{d.themes[0]} <Icon name="chevronRight" size={16}/></button>
            </div>
            <ul className="rec-tools grid grid-cols-2 gap-2.5">
              {categories
                .flatMap((c) => c.games)
                .filter((g) => ["/outlook","/sky","/lot","/chart","/lenormand","/numerology","/answer-book"].includes(g.path))
                .map((g) => (
                  <li key={g.path}>
                    <Link href={href(g.path)} className="glass flex min-h-[64px] items-center gap-2.5 rounded-[20px] px-3 py-2.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--chip-on)] text-accent">
                        <Icon name={g.icon ?? "sparkle"} size={22} />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="line-clamp-2 text-[14px] font-semibold leading-5">{g.title}</span>
                        <span className="text-[12px] text-soft">{g.freq}</span>
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
            <div className="rec-heading">
              <h2>{t.explore.assess}</h2>
              <button onClick={()=>select("assess")}>{d.themes[0]} <Icon name="chevronRight" size={16}/></button>
            </div>
            {quizItems}
          </>
        )}
        {tab === "tarot" && tarotItems}
        {tab === "assess" && <div className="flex flex-col gap-4">
          <PairEntry />
          <Link href={href("/japan")} className="glass-strong flex min-h-16 items-center gap-3 rounded-[24px] px-4 py-3">
            <Icon name="compass" size={24} className="shrink-0 text-tab" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="text-[16px]">{japanCopy[locale].title}</b><span className="text-[13px] leading-5 text-muted">{japanCopy[locale].scenes}</span></span>
            <Icon name="chevronRight" size={18} className="shrink-0" />
          </Link>
          <AssessmentShelf quizzes={open} loading={quizzes.loading} error={!!quizzes.error} retry={quizzes.reload} />
        </div>}
      </section>
    </main>
  );
}
