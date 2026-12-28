"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Waterfall, moodColor } from "@/components/community/PostTile";
import { TodayFeeling } from "@/components/community/TodayFeeling";
import { TopicCard } from "@/components/community/TopicCard";
import { Chip, Notice } from "@/components/ui";
import { answered } from "@/i18n/answered";
import { caring } from "@/i18n/caring";
import { companion } from "@/i18n/companion";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import { MOODS, SESSION_LANGS, errorText, useQuery, type CommunityMeta, type CompanionMe, type Direction, type Mood, type PostCard, type SessionLang } from "@/lib/talk";

type Tab = "recommended" | "waiting" | "following" | "holes";
const TABS = ["recommended", "waiting", "holes"] as const;

/**
 * 社区（PRD F07）：参照双列笔记流。顶部分推荐、等你回应和树洞，关注的人是右上角的快捷入口；下面一行按板块切换，卡片两列错落排列。
 * 推荐页最上面是“我想说说”“我想陪伴别人”、今日心情和今天的话题；一旦开始筛选就收起来，只留帖子。
 * 按发布时间排，不按共鸣或回应数排序；只有“等你回应”先列读者的语言、再按等得最久排。树洞分栏顶部固定显示求助资源，可以按心情看。
 * 选了哪一栏、看哪种心情记在地址里，从首页可以直接打开“等你回应”，看完帖子返回也还在原来那一栏。
 */
export default function CommunityPage() {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const meta = useApi<CommunityMeta>("/community/meta", locale);
  const query = useQuery();
  const c = caring[locale];
  const tab: Tab = [...TABS, "following" as const].find((k) => k === query?.get("tab")) ?? "recommended";
  const mood = tab === "holes" ? (MOODS.find((m) => m === query?.get("mood")) ?? null) : null;
  const [, reread] = useState(0);
  const go = (k: Tab, m: Mood | null = null) => {
    window.history.replaceState(null, "", href(k === "recommended" ? "/community" : `/community?tab=${k}${m ? `&mood=${m}` : ""}`));
    reread((n) => n + 1);
  };
  /** 从推荐页上面的卡片进入另一栏：清掉筛选，回到页首 */
  const open = (k: Tab, m: Mood | null = null) => {
    setBoard(null);
    setLang(null);
    setTag(null);
    go(k, m);
    window.scrollTo(0, 0);
  };
  const [board, setBoard] = useState<Direction | null>(null);
  const [lang, setLang] = useState<SessionLang | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [more, setMore] = useState<{ key: string; pages: PostCard[][]; done: boolean }>({ key: "", pages: [], done: false });

  const params = new URLSearchParams({ tab });
  if (board) params.set("board", board);
  if (lang) params.set("lang", lang);
  if (tag) params.set("tag", tag);
  if (mood) params.set("mood", mood);
  const key = params.toString();
  // 还没读到地址里选的是哪一栏时先不取，不然直接打开“等你回应”会白取一次推荐
  const first = useApi<PostCard[]>(!query || (tab === "following" && !user) ? null : `/community/posts?${key}`, locale);
  const extra = more.key === key ? more.pages.flat() : [];
  const posts = [...(first.data ?? []), ...extra];
  const done = more.key === key ? more.done : (first.data?.length ?? 0) < 20;

  const loadMore = async () => {
    const pages = more.key === key ? more.pages : [];
    const next = await api<PostCard[]>(`/community/posts?${key}&page=${pages.length + 1}`, { locale });
    setMore({ key, pages: [...pages, next], done: next.length < 20 });
  };

  const tags = meta.data?.boards.find((b) => b.code === board)?.tags ?? [];
  const greeting = tab === "recommended" && !board && !lang;
  const topic = meta.data?.topics[0];

  return (
    <main className="community-view flex flex-col">
      <header className="sticky top-0 z-10 flex flex-col bg-[var(--bg)]/90 pt-[max(6px,env(safe-area-inset-top))] backdrop-blur-md">
        <h1 className="sr-only">{t.community.title}</h1>
        <div className="flex items-center px-1">
          <Link href={href("/community/me")} aria-label={t.community.me.title} className="flex size-10 shrink-0 items-center justify-center rounded-full">
            <Icon name="user" size={22} />
          </Link>
          <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
            <nav className="mx-auto flex w-max gap-3" aria-label={t.community.title}>
              {TABS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-current={tab === k ? "page" : undefined}
                  onClick={() => go(k)}
                  className={`relative min-h-11 min-w-10 whitespace-nowrap text-[14.5px] transition ${tab === k ? "font-semibold text-ink" : "text-muted"}`}
                >
                  {t.community.tabs[k]}
                  {tab === k && <span className="absolute bottom-1.5 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-[var(--tab-active)]" />}
                </button>
              ))}
            </nav>
          </div>
          <button
            type="button"
            aria-label={c.following}
            aria-pressed={tab === "following"}
            onClick={() => go(tab === "following" ? "recommended" : "following")}
            className={`flex size-10 shrink-0 items-center justify-center rounded-full ${tab === "following" ? "bg-[var(--chip-on)] text-tab" : ""}`}
          >
            <Icon name="people" size={21} />
          </button>
          <Link href={href("/help")} aria-label={t.common.help} className="flex size-10 shrink-0 items-center justify-center rounded-full">
            <Icon name="lifebuoy" size={21} />
          </Link>
        </div>

        {/* 板块一行，像频道一样横向切换 */}
        <div className="flex items-center gap-4 overflow-x-auto px-4 pb-1.5 text-[14px] [scrollbar-width:none]">
          {[null, ...(meta.data?.boards.map((b) => b.code) ?? [])].map((code) => (
            <button
              key={code ?? "all"}
              type="button"
              aria-pressed={board === code}
              onClick={() => {
                setBoard(code);
                setTag(null);
              }}
              className={`min-h-9 shrink-0 whitespace-nowrap ${board === code ? "font-semibold text-ink" : "text-muted"}`}
            >
              {code ? t.directions[code] : t.community.all}
            </button>
          ))}
          <select
            aria-label={t.community.form.lang}
            value={lang ?? ""}
            onChange={(e) => setLang((e.target.value || null) as SessionLang | null)}
            className="ml-auto min-h-9 shrink-0 rounded-full bg-transparent text-[13px] text-muted"
          >
            <option value="">{t.community.allLangs}</option>
            {SESSION_LANGS.map((l) => (
              <option key={l} value={l}>
                {t.langs[l]}
              </option>
            ))}
          </select>
        </div>
        {tags.length > 0 && (
          <div className="flex gap-1 overflow-x-auto px-3 pb-1.5 [scrollbar-width:none]">
            {tags.map((g) => (
              <Chip key={g} active={tag === g} onClick={() => setTag(tag === g ? null : g)}>
                # {(t.tags as Record<string, string>)[g] ?? g}
              </Chip>
            ))}
          </div>
        )}
      </header>

      <div className="flex flex-col gap-3 px-3 pb-3 pt-3">
        {greeting && (
          <>
            <div className="grid grid-cols-2 gap-2.5 text-[15px] font-semibold">
              <Link href={href("/community/new?kind=HOLE")} className="btn-primary !min-h-14 !rounded-[18px] !px-3 text-center !text-[15px] leading-5 break-keep">
                <Icon name="pen" size={18} className="shrink-0" />
                {c.speak}
              </Link>
              <button type="button" onClick={() => open("waiting")} className="glass-strong flex min-h-14 items-center justify-center gap-2 rounded-[18px] px-3 text-center leading-5 break-keep">
                <Icon name="heart" size={18} className="shrink-0 text-accent" />
                {c.accompany}
              </button>
            </div>
            <TodayFeeling key={user?.id ?? "guest"} onSame={(m) => open("holes", m)} />
            {/* 话题还没取到时先占住位置，下面的帖子不会被往下推 */}
            {topic ? <TopicCard topic={topic} /> : meta.loading && <div aria-hidden="true" className="h-[172px] rounded-[20px] bg-[var(--chip-on)] opacity-50" />}
          </>
        )}
        {tab === "following" && <h2 className="px-1 text-[15px] font-semibold">{c.following}</h2>}
        {tab === "holes" && (
          <section className="flex flex-col gap-3 rounded-[18px] bg-[linear-gradient(150deg,var(--hero-from),var(--hero-to))] px-4 py-3.5 text-[var(--hero-ink)]">
            <p className="flex items-start gap-2 text-[13px] leading-6 text-[var(--hero-muted)]">
              <Icon name="moon" size={18} className="mt-0.5 shrink-0" />
              {t.community.hole.banner}
            </p>
            <div className="flex gap-2">
              <Link href={href("/help")} className="flex min-h-10 flex-1 items-center justify-center rounded-full bg-white/15 text-[13px] font-semibold">
                {t.community.hole.help}
              </Link>
              <Link href={href("/community/new?kind=HOLE")} className="flex min-h-10 flex-1 items-center justify-center rounded-full bg-white text-[13px] font-semibold text-[#1b2150]">
                {t.community.hole.write}
              </Link>
            </div>
          </section>
        )}
        {tab === "holes" && (
          <div role="group" aria-label={c.feeling.filter} className="-mx-3 flex gap-1.5 overflow-x-auto px-3 py-0.5 [scrollbar-width:none]">
            {MOODS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mood === m}
                onClick={() => go("holes", mood === m ? null : m)}
                style={{ background: moodColor[m].bg, color: moodColor[m].fg }}
                className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] whitespace-nowrap ${mood === m ? "font-semibold ring-2 ring-[var(--tab-active)]" : mood ? "opacity-60" : ""}`}
              >
                {t.community.moods[m]}
              </button>
            ))}
          </div>
        )}

        {tab === "waiting" && <p className="px-1 text-[13px] leading-5 text-muted">{answered[locale].order}</p>}
        {tab === "waiting" && features.companions && <CompanionEntry key={user?.id ?? "guest"} />}
        {tab === "following" && !user && <Notice>{t.community.loginFirst}</Notice>}
        {first.error && <Notice tone="danger">{errorText(t, first.error)}</Notice>}
        {(!query || first.loading) && !first.data && <p className="min-h-[70vh] py-10 text-center text-muted">{t.common.loading}</p>}
        {first.data && posts.length === 0 && <p className="py-10 text-center text-[14px] text-muted">{t.community.empty}</p>}

        <Waterfall posts={posts} />
        {posts.length > 0 && !done && (
          <button type="button" onClick={loadMore} className="btn-ghost glass mx-auto !min-h-10 text-[14px]">
            {t.community.more}
          </button>
        )}
        <p className="px-2 pb-2 text-center text-[12px] leading-5 text-soft">{t.community.rules}</p>
      </div>

      <Link
        href={href(tab === "holes" ? "/community/new?kind=HOLE" : "/community/new")}
        aria-label={t.community.new}
        className="compose-action btn-primary fixed bottom-[calc(max(12px,env(safe-area-inset-bottom))+84px)] right-[max(16px,calc(50%-199px))] z-20 !size-14 !rounded-full !p-0"
      >
        <Icon name="plus" size={26} />
      </Link>
    </main>
  );
}

/** “等你回应”里的陪伴者入口：已经是陪伴者的直接去领取，其余的看说明和申请 */
function CompanionEntry() {
  const { href, locale } = useI18n();
  const { user } = useSession();
  const c = companion[locale];
  const me = useApi<CompanionMe | undefined>(user ? "/community/companion" : null, locale);
  const active = me.data?.status === "ACTIVE";
  return (
    <Link href={href("/community/companion")} className="glass flex min-h-14 items-center gap-3 rounded-[18px] px-4 py-2.5">
      <Icon name="heart" size={20} className="shrink-0 text-accent" />
      <span className="flex min-w-0 flex-1 flex-col text-[14px] leading-5">
        <span className="font-semibold">{active ? c.desk : c.join}</span>
        {!active && <span className="text-[12px] text-muted">{c.invite}</span>}
      </span>
      <Icon name="chevronRight" size={16} className="shrink-0 text-soft" />
    </Link>
  );
}
