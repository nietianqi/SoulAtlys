"use client";

import Link from "next/link";
import { useState } from "react";
import { Waterfall } from "@/components/community/PostTile";
import { TopicCard } from "@/components/community/TopicCard";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { caring } from "@/i18n/caring";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { errorText, useQuery, type CommunityMeta, type PostCard, type TopicCode } from "@/lib/talk";

/** 每日话题：问题、匿名回答的入口和大家的回答，按发布时间排；下面是前几天的话题，仍然可以回答。?topic= 指定哪一个，不写就是今天的 */
export default function TopicPage() {
  const { t, href, locale } = useI18n();
  const c = caring[locale].topic;
  const query = useQuery();
  const meta = useApi<CommunityMeta>("/community/meta", locale);
  const topics = meta.data?.topics ?? [];
  const asked = query?.get("topic");
  // 从旧回答点进来的话题可能已经不在最近七天里，仍然能看、能回答
  const topic = asked && Object.hasOwn(c.questions, asked) ? (asked as TopicCode) : topics[0];

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={c.title} backHref={href("/community")} />
      <div className="flex flex-col gap-4 px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
        {meta.error && <Notice tone="danger">{errorText(t, meta.error)}</Notice>}
        {query && topic && (
          <>
            <TopicCard topic={topic} today={topic === topics[0]} more={false} />
            <p className="px-1 text-[13px] leading-5 text-muted">{c.hint}</p>
            <Answers key={topic} topic={topic} />
            <nav aria-label={c.others} className="flex flex-col gap-2 pt-2">
              <h2 className="serif px-1 text-[17px] font-semibold">{c.others}</h2>
              {topics
                .filter((k) => k !== topic)
                .map((k) => (
                  <Link key={k} href={href(`/community/topic?topic=${k}`)} className="glass flex min-h-14 items-center gap-3 rounded-[18px] px-4 py-2.5 text-[14px] leading-6">
                    <span className="flex-1 break-keep [overflow-wrap:anywhere]">{c.questions[k]}</span>
                    <Icon name="chevronRight" size={16} className="shrink-0 text-soft" />
                  </Link>
                ))}
            </nav>
          </>
        )}
      </div>
    </main>
  );
}

function Answers({ topic }: { topic: TopicCode }) {
  const { t, locale } = useI18n();
  const first = useApi<PostCard[]>(`/community/posts?topic=${topic}`, locale);
  const [pages, setPages] = useState<PostCard[][]>([]);
  const posts = [...(first.data ?? []), ...pages.flat()];
  const last = pages.at(-1) ?? first.data ?? [];
  const more = async () => {
    const next = await api<PostCard[]>(`/community/posts?topic=${topic}&page=${pages.length + 1}`, { locale });
    setPages((list) => [...list, next]);
  };
  if (first.error) return <Notice tone="danger">{errorText(t, first.error)}</Notice>;
  if (!first.data) return <p className="py-10 text-center text-muted">{t.common.loading}</p>;
  if (posts.length === 0) return <p className="py-8 text-center text-[14px] text-muted">{caring[locale].topic.empty}</p>;
  return (
    <>
      <Waterfall posts={posts} inTopic />
      {last.length === 20 && (
        <button type="button" onClick={more} className="btn-ghost glass mx-auto !min-h-11 text-[14px]">
          {t.community.more}
        </button>
      )}
    </>
  );
}
