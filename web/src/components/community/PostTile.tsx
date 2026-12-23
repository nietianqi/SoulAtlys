"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { shownName, type Direction, type Mood, type PostCard } from "@/lib/talk";

// 每个板块一种封面底色（首版不上传图片，封面用文字）
export const cover: Record<Direction, string> = {
  LOVE: "from-[#f3b6c8] to-[#9a7be0]",
  JAPAN_LIFE: "from-[#9fd5e8] to-[#5c7fd6]",
  EMOTION: "from-[#c7c3f2] to-[#6d6fc4]",
  FAMILY: "from-[#f6d49b] to-[#d88b5c]",
  PEOPLE: "from-[#a8e0c4] to-[#4f9c8a]",
  WORK: "from-[#c8d0e0] to-[#6a7896]",
  SELF: "from-[#f1c9a0] to-[#b07a9e]",
};

// 树洞按心情取底色；深夜发的统一用夜色
export const moodColor: Record<Mood, { bg: string; fg: string }> = {
  SAD: { bg: "#DCE6EF", fg: "#2F5070" },
  LONELY: { bg: "#E8DDEB", fg: "#6B3F73" },
  ANXIOUS: { bg: "#FBEDE6", fg: "#9A4F2E" },
  TIRED: { bg: "#ECE8E1", fg: "#3A3550" },
  CALM: { bg: "#E3EBDD", fg: "#3E6A3A" },
  HAPPY: { bg: "#F4E7C5", fg: "#7A5A12" },
};
export const nightColor = { bg: "#2E3570", fg: "#F4DFA4" };

export function holeColor(mood: Mood | null, lateNight: boolean) {
  return lateNight || !mood ? nightColor : moodColor[mood];
}

/** 还在等第一条回应：求助帖，或愿意收回应的树洞 */
function awaits(p: PostCard): boolean {
  return p.replies === 0 && (p.kind === "HELP" || p.replyMode === "REPLIES");
}

/**
 * 社区卡片，参照双列笔记流：上面是文字封面，下面是标题、话题、显示名，右下角是回应数和共鸣数。
 * 共鸣数只是显示，不参与排序；作者隐藏数字时只显示图标。
 */
export function PostTile({ post: p }: { post: PostCard }) {
  const { t, href } = useI18n();
  const hole = p.kind === "HOLE";
  return (
    <Link
      href={href(`/community/p/${p.id}`)}
      className="post-tile flex flex-col overflow-hidden rounded-[19px] bg-[var(--glass-strong)] shadow-[0_2px_10px_rgba(40,50,120,0.07)] ring-1 ring-[var(--line)]"
    >
      {hole ? <HoleCover post={p} /> : <TextCover post={p} />}
      <div className="flex flex-col gap-1.5 px-2.5 pb-2.5 pt-2">
        {p.title && <h3 className="line-clamp-2 text-[14px] font-semibold leading-5">{p.title}</h3>}
        {p.tags.length > 0 && (
          <p className="truncate text-[12px] text-tab">{p.tags.map((g) => `#${(t.tags as Record<string, string>)[g] ?? g}`).join(" ")}</p>
        )}
        {awaits(p) && <span className="text-[12px] text-accent">{t.community.noReply}</span>}
        <div className="flex items-center gap-1.5 text-[12px] text-muted">
          <Avatar name={p.avatar} size={18} />
          <span className="min-w-0 flex-1 truncate">{shownName(t, p)}</span>
          <span className="flex items-center gap-0.5" aria-label={fmt(t.community.replies, { n: p.replies })}>
            <Icon name="chat" size={13} />
            <span className="tabular-nums">{p.replies}</span>
          </span>
          <span className="flex items-center gap-0.5" aria-label={t.community.resonance}>
            <Icon name="heart" size={13} />
            {p.reactions !== null && <span className="tabular-nums">{p.reactions}</span>}
          </span>
        </div>
      </div>
    </Link>
  );
}

function TextCover({ post: p }: { post: PostCard }) {
  const { t } = useI18n();
  return (
    <div className={`post-gradient flex min-h-28 flex-col gap-2 bg-gradient-to-br ${cover[p.board]} px-3 pb-2.5 pt-2.5 text-white`}>
      {/* 窄卡片上两个标签放不下时换行，不叠在一起 */}
      <div className="flex flex-wrap gap-1 text-[12px] leading-4 break-keep">
        <span className="rounded-full bg-black/20 px-2 py-0.5 backdrop-blur">
          {t.community.kinds[p.kind]}
          {p.want && ` · ${t.community.wants[p.want]}`}
        </span>
        {p.cardKind && (
          <span className="rounded-full bg-white/25 px-2 py-0.5">{p.cardKind === "TAROT" ? t.community.card.tarot : t.community.card.quiz}</span>
        )}
      </div>
      <p className="mt-auto line-clamp-4 text-[14px] leading-[1.6] opacity-95">{p.excerpt}</p>
      <span className="self-end rounded bg-black/15 px-1 text-[12px]">{t.langs[p.lang]}</span>
    </div>
  );
}

function HoleCover({ post: p }: { post: PostCard }) {
  const { t } = useI18n();
  const c = holeColor(p.mood, p.lateNight);
  return (
    <div style={{ background: c.bg, color: c.fg }} className="flex min-h-32 flex-col gap-2 px-3 pb-2.5 pt-2.5">
      <div className="flex flex-wrap gap-1 text-[12px] leading-4 break-keep">
        <span className="rounded-full bg-white/40 px-2 py-0.5">
          {t.community.kinds.HOLE}
          {p.mood && ` · ${t.community.moods[p.mood]}`}
        </span>
        {p.lateNight && (
          <span className="flex items-center gap-0.5 rounded-full bg-[#E9C46A] px-2 py-0.5 text-[#22264A]">
            <Icon name="moon" size={11} />
            {t.community.lateNight}
          </span>
        )}
      </div>
      <p className="serif line-clamp-6 text-[14px] leading-[1.7]">{p.excerpt}</p>
      <span className="mt-auto self-end rounded bg-black/10 px-1 text-[12px]">{t.langs[p.lang]}</span>
    </div>
  );
}

/** 估算卡片高度，按“先放进矮的一列”排成两列，读起来仍大致按时间顺序 */
function estimate(p: PostCard): number {
  const text = Math.min(p.excerpt.length, p.kind === "HOLE" ? 90 : 60);
  return 130 + text * 1.3 + (p.title ? 44 : 0) + (p.tags.length ? 16 : 0) + (awaits(p) ? 16 : 0);
}

export function Waterfall({ posts }: { posts: PostCard[] }) {
  const cols: [PostCard[], PostCard[]] = [[], []];
  const height = [0, 0];
  for (const p of posts) {
    const i = height[0] <= height[1] ? 0 : 1;
    cols[i].push(p);
    height[i] += estimate(p);
  }
  return (
    <div className="post-grid grid grid-cols-2 items-start gap-3">
      {cols.map((col, i) => (
        <div key={i} className="flex min-w-0 flex-col gap-3">
          {col.map((p) => (
            <PostTile key={p.id} post={p} />
          ))}
        </div>
      ))}
    </div>
  );
}
