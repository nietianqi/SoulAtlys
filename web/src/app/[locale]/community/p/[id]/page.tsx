"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { cover, holeColor } from "@/components/community/PostTile";
import { NicknameForm } from "@/components/community/NicknameForm";
import { Icon } from "@/components/icons";
import { Avatar, Notice } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { ApiError, api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { REACTIONS, errorText, reasonText, shownName, type CommentView, type PostView, type ReactionKind, type SharedCard } from "@/lib/talk";

const REASONS = ["PRIVACY", "HARASSMENT", "IMPERSONATION", "FORTUNE_SERVICE", "OFF_PLATFORM", "SPAM", "DANGER", "OTHER"] as const;

/**
 * 帖子详情（PRD F07），参照笔记详情页：顶部作者栏，文字封面，正文和话题，四种共鸣，回应列表，底部固定的输入栏。
 * 树洞可能匿名显示：此时没有关注和拉黑入口，作者在评论区也用匿名名。
 */
export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const { user } = useSession();
  const post = useApi<PostView>(`/community/posts/${id}`, locale);
  const p = post.data;
  const [err, setErr] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState<{ type: "POST" | "COMMENT"; id: number } | null>(null);
  const [composing, setComposing] = useState<{ replyTo: CommentView | null } | null>(null);
  const commentsRef = useRef<HTMLElement>(null);

  const needLogin = () => {
    scratch.set("returnTo", `/community/p/${id}`);
    router.push(href("/login"));
  };

  const act = async (fn: () => Promise<unknown>) => {
    setErr(null);
    if (!user) return needLogin();
    try {
      await fn();
      post.reload();
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  const remove = () => {
    if (!window.confirm(t.community.detail.deleteConfirm)) return;
    act(async () => {
      await api(`/community/posts/${id}`, { method: "DELETE" });
      router.replace(href("/community/me"));
    });
  };

  const block = () => {
    if (!p?.nickname || !window.confirm(t.community.detail.blockConfirm)) return;
    act(async () => {
      await api(`/community/blocks/${encodeURIComponent(p.nickname!)}`, { method: "PUT" });
      router.replace(href("/community"));
    });
  };

  const settings = (body: { hideCounts?: boolean; replyMode?: string }) =>
    act(() => api(`/community/posts/${id}/settings`, { method: "PUT", body })).then(() => setMenu(false));

  const react = (k: ReactionKind) =>
    act(() => (p?.myReaction === k ? api(`/community/posts/${id}/reaction`, { method: "DELETE" }) : api(`/community/posts/${id}/reaction`, { method: "PUT", body: { kind: k } })));

  const startReply = (replyTo: CommentView | null) => (user ? setComposing({ replyTo }) : needLogin());

  return (
    <main className="flex min-h-dvh flex-col pb-[calc(76px+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-[var(--bg)]/90 px-2 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <Link href={href("/community")} aria-label={t.common.back} className="flex size-10 shrink-0 items-center justify-center rounded-full">
          <Icon name="chevronLeft" size={22} />
        </Link>
        {p && (
          <>
            <Avatar name={p.avatar} size={32} />
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{shownName(t, p)}</span>
            {!p.mine && p.nickname && (
              <button
                type="button"
                onClick={() => act(() => api(`/community/follow/${encodeURIComponent(p.nickname!)}`, { method: p.followingAuthor ? "DELETE" : "PUT" }))}
                className={`min-h-8 shrink-0 rounded-full px-4 text-[13px] ${p.followingAuthor ? "text-muted ring-1 ring-line" : "font-semibold text-tab ring-1 ring-[var(--tab-active)]"}`}
              >
                {p.followingAuthor ? t.community.detail.following : t.community.detail.follow}
              </button>
            )}
            <button type="button" aria-label={t.community.post.more} aria-expanded={menu} onClick={() => setMenu(!menu)} className="flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon name="more" size={22} />
            </button>
          </>
        )}
      </header>

      {post.error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{post.error.code === "POST_GONE" ? t.community.detail.gone : errorText(t, post.error)}</Notice>
        </div>
      )}

      {p && (
        <div className="flex flex-col gap-4 px-4">
          {menu && (
            <div className="glass-strong flex flex-col rounded-[18px] p-1 text-[14px]">
              {p.mine ? (
                <>
                  <MenuItem onClick={() => router.push(href(`/community/new?edit=${p.id}`))}>{t.community.detail.edit}</MenuItem>
                  <MenuItem onClick={() => settings({ hideCounts: !p.hideCounts })}>{p.hideCounts ? t.community.post.showCounts : t.community.post.hideCounts}</MenuItem>
                  {p.kind === "HOLE" && (
                    <MenuItem onClick={() => settings({ replyMode: p.replyMode === "REPLIES" ? "REACTIONS" : "REPLIES" })}>
                      {p.replyMode === "REPLIES" ? t.community.post.closeReplies : t.community.post.openReplies}
                    </MenuItem>
                  )}
                  <MenuItem danger onClick={remove}>
                    {t.common.delete}
                  </MenuItem>
                </>
              ) : (
                <>
                  <MenuItem onClick={() => (user ? (setReporting({ type: "POST", id: p.id }), setMenu(false)) : needLogin())}>{t.community.detail.report}</MenuItem>
                  {p.nickname && (
                    <MenuItem danger onClick={block}>
                      {t.community.detail.block}
                    </MenuItem>
                  )}
                </>
              )}
            </div>
          )}

          {p.mine && p.status !== "PUBLISHED" && (
            <Notice tone={p.status === "PENDING" ? "accent" : "danger"}>
              {t.community.detail.status[p.status]}
              {p.reviewReason && ` · ${fmt(t.community.detail.reason, { reason: reasonText(t, p.reviewReason) })}`}
            </Notice>
          )}
          {p.mine && p.pendingRevision && p.pendingRevision !== "APPROVED" && <Notice tone="accent">{t.community.detail.revision[p.pendingRevision]}</Notice>}
          {p.expired && <Notice tone="accent">{t.community.hole.expired}</Notice>}

          <article className="flex flex-col gap-3">
            <PostCover post={p} />
            {p.kind !== "HOLE" && (
              <>
                <h1 className="text-[18px] font-bold leading-7">{p.title}</h1>
                <p className="whitespace-pre-wrap text-[15px] leading-7">{p.body}</p>
              </>
            )}
            {p.kind === "HOLE" && p.title && <h1 className="text-[17px] font-bold leading-7">{p.title}</h1>}
            {p.tags.length > 0 && (
              <p className="flex flex-wrap gap-x-2 text-[14px] text-tab">
                {p.tags.map((g) => (
                  <span key={g}>#{(t.tags as Record<string, string>)[g] ?? g}</span>
                ))}
              </p>
            )}
            {p.card && <ResultCard card={p.card} />}
            <p className="text-[12px] text-soft">
              {p.publishedAt && formatDate(p.publishedAt, locale)} · {t.directions[p.board]} · {t.langs[p.lang]}
              {p.lang !== locale && ` · ${t.community.original}`}
            </p>
          </article>

          <ReactionBar post={p} onReact={react} />

          {reporting && <ReportBox target={reporting} onClose={() => setReporting(null)} />}
          {err && <Notice tone="danger">{err}</Notice>}

          <Comments
            ref={commentsRef}
            post={p}
            onChanged={post.reload}
            onReply={startReply}
            onReport={(cid) => setReporting({ type: "COMMENT", id: cid })}
            onError={setErr}
          />
        </div>
      )}

      {p && (
        <BottomBar
          post={p}
          composing={composing}
          onCompose={() => startReply(null)}
          onClose={() => setComposing(null)}
          onSent={() => {
            setComposing(null);
            post.reload();
          }}
          onBookmark={() => act(() => api(`/community/posts/${id}/bookmark`, { method: p.bookmarked ? "DELETE" : "PUT" }))}
          onComments={() => commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        />
      )}
    </main>
  );
}

function MenuItem({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-11 rounded-[14px] px-4 text-left ${danger ? "text-danger" : ""}`}>
      {children}
    </button>
  );
}

/** 文字封面：求助和分享用板块底色写标题；树洞用心情底色写正文，深夜发的用夜色 */
function PostCover({ post: p }: { post: PostView }) {
  const { t } = useI18n();
  if (p.kind === "HOLE") {
    const c = holeColor(p.mood, p.lateNight);
    return (
      <div style={{ background: c.bg, color: c.fg }} className="flex min-h-44 flex-col gap-3 rounded-[20px] px-5 py-4">
        <div className="flex flex-wrap gap-1.5 text-[12px]">
          <span className="rounded-full bg-white/40 px-2.5 py-0.5">
            {t.community.kinds.HOLE}
            {p.mood && ` · ${t.community.moods[p.mood]}`}
          </span>
          {p.lateNight && (
            <span className="flex items-center gap-1 rounded-full bg-[#E9C46A] px-2.5 py-0.5 text-[#22264A]">
              <Icon name="moon" size={12} />
              {t.community.lateNight}
            </span>
          )}
        </div>
        <p className="serif whitespace-pre-wrap text-[17px] leading-8">{p.body}</p>
      </div>
    );
  }
  return (
    <div className={`flex min-h-44 flex-col gap-3 rounded-[20px] bg-gradient-to-br ${cover[p.board]} px-5 py-4 text-white`}>
      <span className="self-start rounded-full bg-black/20 px-2.5 py-0.5 text-[12px] backdrop-blur">
        {t.community.kinds[p.kind]}
        {p.want && ` · ${t.community.wants[p.want]}`}
      </span>
      <p className="serif my-auto text-[22px] font-bold leading-9">{p.title}</p>
    </div>
  );
}

/** 四种共鸣：每人选一种，再点一次撤回，点另一种改选。数字公开，作者隐藏后他人只看到按钮 */
function ReactionBar({ post: p, onReact }: { post: PostView; onReact: (k: ReactionKind) => void }) {
  const { t } = useI18n();
  return (
    <section aria-label={t.community.resonance} className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2">
        {REACTIONS.map((k) => {
          const on = p.myReaction === k;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              disabled={p.mine || p.status !== "PUBLISHED" || p.expired}
              onClick={() => onReact(k)}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[16px] px-1 text-[13px] transition disabled:opacity-80 ${
                on ? "bg-[linear-gradient(160deg,var(--primary-from),var(--primary-to))] font-semibold text-[var(--on-primary)] shadow-[var(--primary-glow)]" : "glass"
              }`}
            >
              <span className="leading-4">{t.community.reactions[k]}</span>
              {p.reactions && <span className={`text-[12px] tabular-nums ${on ? "" : "text-muted"}`}>{p.reactions[k]}</span>}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-soft">
        {t.community.post.reactionHint}
        {p.mine && p.hideCounts && ` ${t.community.post.countsHidden}`}
      </p>
    </section>
  );
}

function ResultCard({ card }: { card: SharedCard }) {
  const { t, href } = useI18n();
  if (card.kind === "TAROT") {
    return (
      <div className="glass flex flex-col gap-2 rounded-[20px] p-4">
        <span className="text-[12px] text-muted">{t.community.card.tarot}</span>
        <p className="serif text-[18px] font-semibold">
          {card.tarot.card.roman} · {card.tarot.card.name}
          <span className="ml-2 text-[13px] font-normal text-muted">{card.tarot.card.keyword}</span>
        </p>
        <p className="text-[14px] leading-6">{card.tarot.question}</p>
        <Link href={href("/tarot/daily")} className="self-start text-[13px] font-semibold text-tab">
          {t.community.card.tryTarot} →
        </Link>
      </div>
    );
  }
  const max = Math.max(1, ...card.quiz.counts.map((c) => c.count));
  return (
    <div className="glass flex flex-col gap-2 rounded-[20px] p-4">
      <span className="text-[12px] text-muted">
        {t.community.card.quiz} · {card.quiz.title}
      </span>
      <ul className="grid grid-cols-[fit-content(55%)_1fr_auto] items-center gap-x-2 gap-y-1.5 text-[13px]">
        {card.quiz.counts.map((c) => (
          <li key={c.key} className="contents">
            <span className={card.quiz.top.includes(c.key) ? "font-semibold" : "text-muted"}>{c.label}</span>
            <span className="h-2 rounded-full bg-[var(--line)]">
              <span className="block h-2 rounded-full bg-[var(--tab-active)]" style={{ width: `${(c.count / max) * 100}%` }} />
            </span>
            <span className="tabular-nums">{c.count}</span>
          </li>
        ))}
      </ul>
      <Link href={href(`/quiz/${card.quiz.slug}`)} className="self-start text-[13px] font-semibold text-tab">
        {t.community.card.tryQuiz} →
      </Link>
    </div>
  );
}

/** 回应列表：按时间排；区分作者、版主和认证咨询师；作者可以把别人的回应标记为“有帮助”，回复别人时叫“追问” */
function Comments({
  ref,
  post,
  onChanged,
  onReply,
  onReport,
  onError,
}: {
  ref: React.Ref<HTMLElement>;
  post: PostView;
  onChanged: () => void;
  onReply: (c: CommentView) => void;
  onReport: (id: number) => void;
  onError: (msg: string) => void;
}) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();

  const remove = async (id: number) => {
    if (!window.confirm(t.community.detail.deleteConfirm)) return;
    await api(`/community/comments/${id}`, { method: "DELETE" }).catch(() => undefined);
    onChanged();
  };

  const helpful = async (c: CommentView) => {
    try {
      await api(`/community/comments/${c.id}/helpful`, { method: c.helpful ? "DELETE" : "PUT" });
      onChanged();
    } catch (e) {
      onError(errorText(t, e));
    }
  };

  return (
    <section ref={ref} className="flex scroll-mt-16 flex-col gap-1 border-t border-line pt-3">
      <h2 className="text-[14px] text-muted">{fmt(t.community.replies, { n: post.comments.filter((c) => c.status === "VISIBLE").length })}</h2>
      <ul className="flex flex-col">
        {post.comments.map((c) => (
          <li key={c.id} className={`flex gap-2.5 py-3 ${c.role === "COUNSELOR" ? "glass my-1 rounded-[18px] px-3" : ""}`}>
            <Avatar name={c.avatar} size={30} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
                <span className="text-muted">{shownName(t, c)}</span>
                {c.byAuthor && <span className="rounded-full bg-[var(--chip-on)] px-1.5 text-[11px] text-tab ring-1 ring-[var(--line)]">{t.community.post.author}</span>}
                {c.role !== "USER" && (
                  <span className={`rounded-full bg-[var(--chip-on)] px-1.5 py-0.5 text-[11px] ${c.role === "COUNSELOR" ? "text-accent" : "text-tab"}`}>
                    {t.community.detail.roles[c.role]}
                  </span>
                )}
                {c.status === "PENDING" && <span className="text-[11px] text-accent">{t.community.detail.pendingComment}</span>}
              </div>
              {c.replyTo && (
                <p className="border-l-2 border-line pl-2 text-[12px] text-soft">
                  {shownName(t, c.replyTo)}：{c.replyTo.excerpt}
                </p>
              )}
              {c.replyToRemoved && <p className="border-l-2 border-line pl-2 text-[12px] text-soft">{t.community.detail.removedQuote}</p>}
              <p className="whitespace-pre-wrap text-[14px] leading-6">{c.body}</p>
              {c.helpful && (
                <span className="flex items-center gap-1 self-start rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[11px] text-accent ring-1 ring-[var(--line)]">
                  <Icon name="check" size={12} />
                  {t.community.post.helpful}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-x-3 text-[12px] text-soft">
                <span>{formatDate(c.createdAt, locale)}</span>
                {c.status === "VISIBLE" && post.canReply && (
                  <button type="button" onClick={() => onReply(c)} className="min-h-8">
                    {post.mine && !c.mine ? t.community.post.followUp : t.community.detail.reply}
                  </button>
                )}
                {post.mine && !c.mine && c.status === "VISIBLE" && post.status === "PUBLISHED" && (
                  <button type="button" onClick={() => helpful(c)} aria-pressed={c.helpful} className={`min-h-8 ${c.helpful ? "text-accent" : ""}`}>
                    {c.helpful ? t.community.post.unmarkHelpful : t.community.post.markHelpful}
                  </button>
                )}
                {c.mine ? (
                  <button type="button" onClick={() => remove(c.id)} className="min-h-8">
                    {t.common.delete}
                  </button>
                ) : (
                  user && (
                    <button type="button" onClick={() => onReport(c.id)} className="min-h-8">
                      {t.community.detail.report}
                    </button>
                  )
                )}
                {c.role === "COUNSELOR" && c.providerId && (
                  <Link
                    href={href(`/talk/p/${c.providerId}`)}
                    onClick={() => scratch.set("talkPick", { providerId: c.providerId, lang: post.lang, direction: post.board, source: "COMMUNITY" })}
                    className="min-h-8 font-semibold text-tab"
                  >
                    {t.community.detail.book}
                  </Link>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 底部固定栏：平时是“说点什么”和收藏、回应数；点开后变成输入框。只收共鸣的树洞，他人这里只显示说明 */
function BottomBar({
  post,
  composing,
  onCompose,
  onClose,
  onSent,
  onBookmark,
  onComments,
}: {
  post: PostView;
  composing: { replyTo: CommentView | null } | null;
  onCompose: () => void;
  onClose: () => void;
  onSent: () => void;
  onBookmark: () => void;
  onComments: () => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [certified, setCertified] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needNick, setNeedNick] = useState(false);
  const [busy, setBusy] = useState(false);
  const replyTo = composing?.replyTo ?? null;
  const shownCount = post.comments.filter((c) => c.status === "VISIBLE").length;

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api(`/community/posts/${post.id}/comments`, { method: "POST", body: { body: text.trim(), replyTo: replyTo?.id ?? null, certified } });
      setText("");
      onSent();
    } catch (e) {
      // 第一次回应前要先设社区昵称：就地设置，设好后再点发送即可
      if (e instanceof ApiError && e.code === "NICKNAME_REQUIRED") setNeedNick(true);
      else setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[430px] border-t border-line bg-[var(--bg)]/95 px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md">
      {composing ? (
        <div className="flex flex-col gap-2">
          {replyTo && <span className="text-[12px] text-muted">{fmt(t.community.detail.replyTo, { name: shownName(t, replyTo) })}</span>}
          {/* 用户刚点了输入栏，直接进入输入 */}
          <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder={t.community.detail.commentPh} className="field resize-none" />
          {post.canCertifiedReply && (
            <label className="flex items-start gap-2 text-[13px]">
              <input type="checkbox" checked={certified} onChange={(e) => setCertified(e.target.checked)} className="mt-1 size-4 accent-[var(--tab-active)]" />
              <span className="flex flex-col">
                {t.community.detail.certifiedReply}
                <span className="text-[12px] text-soft">{t.community.detail.certifiedHint}</span>
              </span>
            </label>
          )}
          {err && <p className="text-[13px] text-danger">{err}</p>}
          {needNick && <NicknameForm current={null} onSaved={() => setNeedNick(false)} />}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost glass !min-h-10 !px-4 !text-[14px]">
              {t.common.cancel}
            </button>
            <button type="button" disabled={busy || needNick || !text.trim()} onClick={send} className="btn-primary !min-h-10 !px-5 !text-[14px]">
              {t.community.detail.send}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          {post.canReply ? (
            <button type="button" onClick={onCompose} className="flex min-h-10 flex-1 items-center gap-2 rounded-full bg-[var(--glass-strong)] px-4 text-left text-[14px] text-soft ring-1 ring-[var(--line)]">
              <Icon name="pen" size={16} />
              {t.community.post.saySomething}
            </button>
          ) : (
            <span className="flex min-h-10 flex-1 items-center px-2 text-[13px] text-soft">
              {post.kind === "HOLE" && post.status === "PUBLISHED" && !post.expired ? t.community.hole.reactionsOnly : ""}
            </span>
          )}
          <button
            type="button"
            onClick={onBookmark}
            aria-pressed={post.bookmarked}
            aria-label={post.bookmarked ? t.community.detail.bookmarked : t.community.detail.bookmark}
            className={`flex min-h-10 items-center gap-1 px-2 text-[13px] ${post.bookmarked ? "text-tab" : "text-muted"}`}
          >
            <Icon name="bookmark" size={20} fill={post.bookmarked ? "currentColor" : "none"} />
          </button>
          <button type="button" onClick={onComments} aria-label={fmt(t.community.replies, { n: shownCount })} className="flex min-h-10 items-center gap-1 px-2 text-[13px] text-muted">
            <Icon name="chat" size={20} />
            <span className="tabular-nums">{shownCount}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function ReportBox({ target, onClose }: { target: { type: "POST" | "COMMENT"; id: number }; onClose: () => void }) {
  const { t } = useI18n();
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    try {
      const res = await api<{ caseNo: string }>("/community/reports", { method: "POST", body: { targetType: target.type, targetId: target.id, reason, note } });
      setDone(fmt(t.community.report.done, { caseNo: res.caseNo }));
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  return (
    <section className="glass flex flex-col gap-3 rounded-[20px] p-4">
      <div className="flex items-center">
        <h2 className="flex-1 font-semibold">{t.community.report.title}</h2>
        <button type="button" onClick={onClose} aria-label={t.common.cancel} className="flex size-9 items-center justify-center">
          <Icon name="close" size={18} />
        </button>
      </div>
      {done ? (
        <p className="text-[14px] leading-6 text-accent">{done}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            {REASONS.map((r) => (
              <label key={r} className={`flex min-h-10 items-center gap-2 rounded-[12px] px-3 text-[13px] ${reason === r ? "bg-[var(--chip-on)] ring-1 ring-[var(--glass-border)]" : ""}`}>
                <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--tab-active)]" />
                {t.community.report.reasons[r]}
              </label>
            ))}
          </div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder={t.community.report.note} className="field resize-none" />
          {err && <p className="text-[13px] text-danger">{err}</p>}
          <button type="button" disabled={!reason} onClick={submit} className="btn-primary !min-h-10 !text-[15px]">
            {t.community.report.submit}
          </button>
        </>
      )}
    </section>
  );
}
