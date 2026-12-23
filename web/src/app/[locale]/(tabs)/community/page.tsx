"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Waterfall } from "@/components/community/PostTile";
import { Chip, Notice } from "@/components/ui";
import { answered } from "@/i18n/answered";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { SESSION_LANGS, errorText, useQuery, type CommunityMeta, type Direction, type PostCard, type SessionLang } from "@/lib/talk";

type Tab = "recommended" | "waiting" | "following" | "holes";
const TABS: Tab[] = ["recommended", "waiting", "following", "holes"];

/**
 * 社区（PRD F07）：参照双列笔记流。顶部分推荐、等你回应、关注和树洞，下面一行按板块切换，卡片两列错落排列。
 * 按发布时间排，不按共鸣或回应数排序；只有“等你回应”先列读者的语言、再按等得最久排。树洞分栏顶部固定显示求助资源。
 * 选了哪一栏记在地址里，从首页可以直接打开“等你回应”，看完帖子返回也还在原来那一栏。
 */
export default function CommunityPage() {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const meta = useApi<CommunityMeta>("/community/meta", locale);
  const query = useQuery();
  const tab = TABS.find((k) => k === query?.get("tab")) ?? "recommended";
  const [, reread] = useState(0);
  const setTab = (k: Tab) => {
    window.history.replaceState(null, "", href(k === "recommended" ? "/community" : `/community?tab=${k}`));
    reread((n) => n + 1);
  };
  const [board, setBoard] = useState<Direction | null>(null);
  const [lang, setLang] = useState<SessionLang | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [more, setMore] = useState<{ key: string; pages: PostCard[][]; done: boolean }>({ key: "", pages: [], done: false });

  const params = new URLSearchParams({ tab });
  if (board) params.set("board", board);
  if (lang) params.set("lang", lang);
  if (tag) params.set("tag", tag);
  const key = params.toString();
  const first = useApi<PostCard[]>(tab === "following" && !user ? null : `/community/posts?${key}`, locale);
  const extra = more.key === key ? more.pages.flat() : [];
  const posts = [...(first.data ?? []), ...extra];
  const done = more.key === key ? more.done : (first.data?.length ?? 0) < 20;

  const loadMore = async () => {
    const pages = more.key === key ? more.pages : [];
    const next = await api<PostCard[]>(`/community/posts?${key}&page=${pages.length + 1}`, { locale });
    setMore({ key, pages: [...pages, next], done: next.length < 20 });
  };

  const tags = meta.data?.boards.find((b) => b.code === board)?.tags ?? [];

  return (
    <main className="community-view flex flex-col">
      <header className="sticky top-0 z-10 flex flex-col bg-[var(--bg)]/90 pt-[max(6px,env(safe-area-inset-top))] backdrop-blur-md">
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
                  onClick={() => setTab(k)}
                  className={`relative min-h-11 whitespace-nowrap text-[14.5px] transition ${tab === k ? "font-semibold text-ink" : "text-muted"}`}
                >
                  {t.community.tabs[k]}
                  {tab === k && <span className="absolute bottom-1.5 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-[var(--tab-active)]" />}
                </button>
              ))}
            </nav>
          </div>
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

        {tab === "waiting" && <p className="px-1 text-[13px] leading-5 text-muted">{answered[locale].order}</p>}
        {tab === "following" && !user && <Notice>{t.community.loginFirst}</Notice>}
        {first.error && <Notice tone="danger">{errorText(t, first.error)}</Notice>}
        {first.loading && !first.data && <p className="py-10 text-center text-muted">{t.common.loading}</p>}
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
