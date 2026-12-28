"use client";

import Link from "next/link";
import { useState } from "react";
import { NicknameForm } from "@/components/community/NicknameForm";
import { Waterfall } from "@/components/community/PostTile";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Empty, Notice, Segmented } from "@/components/ui";
import { caring } from "@/i18n/caring";
import { companion } from "@/i18n/companion";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import { reasonText, type CommunityProfile, type MyPost, type PostCard } from "@/lib/talk";

type Tab = "posts" | "bookmarks" | "blocked" | "profile";

/** 有人认真回应过、还没写后来怎么样了的帖子，提醒作者可以写一句 */
const canTellLater = (p: MyPost) => p.status === "PUBLISHED" && !p.expired && !p.followedUp && (p.care === "ANSWERED" || p.care === "MORE" || p.care === "HELPED");

/** 我的社区：已发布、待审及驳回的帖子，收藏，拉黑名单，昵称与通知，暖心陪伴者入口 */
export default function CommunityMePage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const [tab, setTab] = useState<Tab>("posts");
  const profile = useApi<CommunityProfile | undefined>(user ? "/community/profile" : null, locale);
  const posts = useApi<MyPost[]>(user && tab === "posts" ? "/community/mine" : null, locale);
  const saved = useApi<PostCard[]>(user && tab === "bookmarks" ? "/community/bookmarks" : null, locale);
  const blocked = useApi<string[]>(user && tab === "blocked" ? "/community/blocks" : null, locale);

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.community.me.title} backHref={href("/community")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/community/me")} className="btn-primary mt-8 self-center">
            {t.login.submit}
          </Link>
        )}
        {user && (
          <Segmented
            label={t.community.me.title}
            value={tab}
            onChange={setTab}
            options={[
              { value: "posts", label: t.community.me.posts },
              { value: "bookmarks", label: t.community.me.bookmarks },
              { value: "blocked", label: t.community.me.blocked },
              { value: "profile", label: t.community.nickname.label },
            ]}
          />
        )}

        {tab === "posts" && posts.data?.length === 0 && (
          <Empty icon="pen" action={{ href: href("/community/new?kind=HOLE"), label: caring[locale].speak }}>{t.community.me.noPosts}</Empty>
        )}
        {tab === "posts" && (
          <ul className="flex flex-col gap-2">
            {posts.data?.map((p) => (
              <li key={p.id}>
                <Link href={href(`/community/p/${p.id}`)} className="glass flex flex-col gap-1 rounded-[18px] px-4 py-3">
                  <span className="flex items-center gap-2">
                    <span className="line-clamp-1 flex-1 font-semibold">{p.title || p.excerpt}</span>
                    <span className={`shrink-0 text-[12px] ${p.expired ? "text-soft" : p.status === "PUBLISHED" ? "text-tab" : p.status === "PENDING" ? "text-accent" : "text-danger"}`}>
                      {p.expired ? t.community.me.expired : t.community.detail.status[p.status]}
                    </span>
                  </span>
                  <span className="text-[12px] text-soft">
                    {formatDate(p.createdAt, locale)} · {p.topic ? caring[locale].topic.title : t.community.kinds[p.kind]} · {t.directions[p.board]} · {fmt(t.community.replies, { n: p.replies })}
                    {p.care && p.status === "PUBLISHED" && !p.expired && ` · ${caring[locale].care.status[p.care]}`}
                    {p.revisionStatus === "PENDING" && ` · ${t.community.detail.revision.PENDING}`}
                  </span>
                  {p.reviewReason && p.status !== "PUBLISHED" && (
                    <span className="text-[12px] text-muted">
                      {fmt(t.community.detail.reason, { reason: reasonText(t, p.reviewReason) })}
                    </span>
                  )}
                  {canTellLater(p) && (
                    <span className="flex items-center gap-1 pt-1 text-[13px] text-tab">
                      <Icon name="pen" size={13} className="shrink-0" />
                      {caring[locale].later.nudge}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {tab === "bookmarks" && (
          <>
            {saved.data?.length === 0 && <Empty icon="bookmark" action={{ href: href("/community"), label: t.community.me.look }}>{t.community.me.noSaved}</Empty>}
            <Waterfall posts={saved.data ?? []} />
          </>
        )}

        {tab === "blocked" && (
          <ul className="flex flex-col gap-2">
            {blocked.data?.length === 0 && <li><Empty icon="people">{t.community.me.noBlocked}</Empty></li>}
            {blocked.data?.map((n) => (
              <li key={n} className="glass flex items-center rounded-[16px] px-4 py-2 text-[14px]">
                <span className="flex-1">{n}</span>
                <button
                  type="button"
                  onClick={() => api(`/community/blocks/${encodeURIComponent(n)}`, { method: "DELETE" }).then(blocked.reload)}
                  className="min-h-9 text-[13px] text-tab"
                >
                  {t.community.me.unblock}
                </button>
              </li>
            ))}
          </ul>
        )}

        {tab === "profile" && user && !profile.loading && (
          <>
            {profile.data === undefined && <Notice>{t.community.nickname.lead}</Notice>}
            <NicknameForm current={profile.data ?? null} onSaved={() => profile.reload()} />
            {features.companions && <Link href={href("/community/companion")} className="glass flex min-h-14 items-center gap-3 rounded-[18px] px-4">
              <Icon name="heart" size={20} className="shrink-0 text-accent" />
              <span className="flex-1 text-[14px] font-semibold">{companion[locale].title}</span>
              <Icon name="chevronRight" size={16} className="shrink-0 text-soft" />
            </Link>}
          </>
        )}
      </div>
    </main>
  );
}
