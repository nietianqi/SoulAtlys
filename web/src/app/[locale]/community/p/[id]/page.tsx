"use client";

import { ResultCard } from "@/components/community/ResultCard";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cover, holeColor } from "@/components/community/PostTile";
import { NicknameForm } from "@/components/community/NicknameForm";
import { AuthorCare, CareBadge, FollowUps, SafetyBox } from "@/components/community/PostCare";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { Avatar, Notice } from "@/components/ui";
import { answered } from "@/i18n/answered";
import { openers } from "@/i18n/openers";
import { caring } from "@/i18n/caring";
import { fmt, useI18n } from "@/i18n/provider";
import { ApiError, api } from "@/lib/api";
import { formatDate, scratch, useApi, useOnLeave } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { REACTIONS, errorText, reasonText, shownName, type CommentView, type PostView, type ReactionKind } from "@/lib/talk";

// 担心安全另有入口（SafetyBox），不混在普通举报里
const REASONS = ["PRIVACY", "HARASSMENT", "IMPERSONATION", "FORTUNE_SERVICE", "OFF_PLATFORM", "SPAM", "OTHER"] as const;

type Target = { type: "POST" | "COMMENT"; id: number };

/**
 * 帖子详情（PRD F07），参照笔记详情页：顶部作者栏，文字封面，正文和话题，四种共鸣，回应列表，底部固定的输入栏。
 * 树洞可能匿名显示：此时没有关注和拉黑入口，作者在评论区也用匿名名。
 * 作者可以改求助状态、写后来怎么样了；别人担心作者的安全时有单独的入口，会提醒值班的人。
 */
export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { t, href, locale } = useI18n();
  const c = caring[locale];
  const router = useRouter();
  const { user } = useSession();
  const post = useApi<PostView>(`/community/posts/${id}`, locale);
  const p = post.data;
  const [err, setErr] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState<Target | null>(null);
  const [safety, setSafety] = useState<Target | null>(null);
  const [composing, setComposing] = useState<{ replyTo: CommentView | null } | null>(null);
  const commentsRef = useRef<HTMLElement>(null);
  // 刚发出的回应命中风险词时，在回应列表上方显示求助资源；离开页面后收起
  const [worried, setWorried] = useState(false);
  // 刚发出的回应太短：照常公开，提示可以再写一句
  const [brief, setBrief] = useState(false);
  useOnLeave(() => {
    setWorried(false);
    setBrief(false);
    setSafety(null);
  });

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

  const settings = (body: { hideCounts?: boolean; replyMode?: string; mailReply?: boolean }) =>
    act(() => api(`/community/posts/${id}/settings`, { method: "PUT", body })).then(() => setMenu(false));

  const react = (k: ReactionKind) =>
    act(() => (p?.myReaction === k ? api(`/community/posts/${id}/reaction`, { method: "DELETE" }) : api(`/community/posts/${id}/reaction`, { method: "PUT", body: { kind: k } })));

  const startReply = (replyTo: CommentView | null) => (user ? setComposing({ replyTo }) : needLogin());

  const removeComment = async (commentId: number) => {
    if (!window.confirm(t.community.detail.deleteConfirm)) return;
    await api(`/community/comments/${commentId}`, { method: "DELETE" }).catch(() => undefined);
    post.reload();
  };

  const report = (target: Target) => {
    setSafety(null);
    setReporting(target);
  };
  const worry = (target: Target) => {
    setMenu(false);
    setReporting(null);
    setSafety(target);
  };
  const live = p?.status === "PUBLISHED" && !p.expired;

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
                  <MenuItem onClick={() => worry({ type: "POST", id: p.id })}>{c.safety.entry}</MenuItem>
                  <MenuItem onClick={() => (user ? (report({ type: "POST", id: p.id }), setMenu(false)) : needLogin())}>{t.community.detail.report}</MenuItem>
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
          {p.support && (
            <section className="flex flex-col gap-3">
              <Notice tone="accent">{c.care.support}</Notice>
              <HelpResources compact />
            </section>
          )}

          <article className="flex flex-col gap-3">
            <PostCover post={p} />
            {p.care && !p.mine && <CareBadge care={p.care} />}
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
            <FollowUps items={p.comments.filter((x) => x.followUp)} onRemove={removeComment} onReport={(cid) => report({ type: "COMMENT", id: cid })} />
          </article>

          {p.mine && live && p.kind !== "SHARE" && !p.topic && <AuthorCare post={p} onChanged={post.reload} />}

          <ReactionBar post={p} onReact={react} />
          {!p.mine && (
            <button type="button" onClick={() => worry({ type: "POST", id: p.id })} className="-my-2 flex min-h-11 items-center gap-1.5 self-start text-[13px] text-muted">
              <Icon name="lifebuoy" size={16} />
              {c.safety.entry}
            </button>
          )}

          {p.mailReply !== null && (p.status === "PUBLISHED" || p.status === "PENDING") && (
            <MailFirstReply checked={p.mailReply} onChange={(on) => settings({ mailReply: on })} />
          )}

          {safety && <SafetyPanel key={`${safety.type}${safety.id}`} target={safety} onLogin={needLogin} onClose={() => setSafety(null)} />}
          {reporting && <ReportBox target={reporting} onSafety={() => worry(reporting)} onClose={() => setReporting(null)} />}
          {err && <Notice tone="danger">{err}</Notice>}

          {worried && <Worried onHide={() => setWorried(false)} />}
          {brief && !worried && (
            <div role="status">
              <Notice tone="accent">{c.care.brief}</Notice>
            </div>
          )}

          <Comments
            ref={commentsRef}
            post={p}
            onChanged={post.reload}
            onReply={startReply}
            onRemove={removeComment}
            onReport={(cid) => report({ type: "COMMENT", id: cid })}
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
          onSent={(sent) => {
            setComposing(null);
            if (sent.crisis) setWorried(true);
            setBrief(sent.brief);
            post.reload();
          }}
          onBookmark={() => act(() => api(`/community/posts/${id}/bookmark`, { method: p.bookmarked ? "DELETE" : "PUT" }))}
          onComments={() => commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        />
      )}
    </main>
  );
}

/** 打开后滚到眼前：入口可能在很下面的一条回应上 */
function SafetyPanel(props: { target: Target; onLogin: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // 用大括号：新版浏览器的 scrollIntoView 会返回 Promise，直接返回会被当成清理函数，页面报错
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div ref={box} className="scroll-mt-16">
      <SafetyBox {...props} />
    </div>
  );
}

/** 刚发出的回应命中风险词：回应照常发出，把求助资源放到眼前 */
function Worried({ onHide }: { onHide: () => void }) {
  const { locale } = useI18n();
  const c = answered[locale];
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <section ref={box} role="status" className="flex flex-col gap-3">
      <Notice tone="accent">{c.worried}</Notice>
      <HelpResources compact />
      <button type="button" onClick={onHide} className="min-h-10 self-center px-4 text-[13px] text-muted">
        {c.hide}
      </button>
    </section>
  );
}

/** 作者还没收到回应时，选要不要在第一条回应到来时收邮件 */
function MailFirstReply({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  const { locale } = useI18n();
  const c = answered[locale];
  return (
    <label className="glass flex items-start gap-3 rounded-[16px] px-4 py-3 text-[14px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--tab-active)]" />
      <span className="flex flex-col leading-6">
        {c.mail}
        <span className="text-[12px] leading-5 text-soft">{c.mailHint}</span>
      </span>
    </label>
  );
}

function MenuItem({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-11 rounded-[14px] px-4 text-left ${danger ? "text-danger" : ""}`}>
      {children}
    </button>
  );
}

/** 文字封面：求助和分享用板块底色写标题；树洞用心情底色写正文，深夜发的用夜色；每日话题先写问题 */
function PostCover({ post: p }: { post: PostView }) {
  const { t, href, locale } = useI18n();
  if (p.kind === "HOLE") {
    const c = holeColor(p.mood, p.lateNight, p.topic !== null);
    return (
      <div style={{ background: c.bg, color: c.fg }} className="flex min-h-44 flex-col gap-3 rounded-[20px] px-5 py-4">
        <div className="flex flex-wrap gap-1.5 text-[12px]">
          <span className="rounded-full bg-white/40 px-2.5 py-0.5">
            {p.topic ? caring[locale].topic.title : t.community.kinds.HOLE}
            {p.mood && ` · ${t.community.moods[p.mood]}`}
          </span>
          {p.lateNight && (
            <span className="flex items-center gap-1 rounded-full bg-[#E9C46A] px-2.5 py-0.5 text-[#22264A]">
              <Icon name="moon" size={12} />
              {t.community.lateNight}
            </span>
          )}
        </div>
        {p.topic && (
          <Link href={href(`/community/topic?topic=${p.topic}`)} className="flex min-h-11 items-center gap-1 text-[14px] leading-6 opacity-85">
            <span>{caring[locale].topic.questions[p.topic]}</span>
            <Icon name="chevronRight" size={15} className="shrink-0" />
          </Link>
        )}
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
      <p className="text-[12px] text-soft">
        {t.community.post.reactionHint}
        {p.mine && p.hideCounts && ` ${t.community.post.countsHidden}`}
      </p>
    </section>
  );
}

/** 回应列表：按时间排；区分作者、版主和认证咨询师；作者可以把别人的回应标记为“有帮助”，回复别人时叫“追问” */
function Comments({
  ref,
  post,
  onChanged,
  onReply,
  onRemove,
  onReport,
  onError,
}: {
  ref: React.Ref<HTMLElement>;
  post: PostView;
  onChanged: () => void;
  onReply: (c: CommentView) => void;
  onRemove: (id: number) => void;
  onReport: (id: number) => void;
  onError: (msg: string) => void;
}) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();

  const comments = post.comments.filter((c) => !c.followUp);
  const helped = comments.filter((c) => c.helpful).length;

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
      <h2 className="text-[14px] text-muted">
        {fmt(t.community.replies, { n: comments.filter((c) => c.status === "VISIBLE").length })}
        {helped > 0 && ` · ${fmt(caring[locale].care.helpful, { n: helped })}`}
      </h2>
      <ul className="flex flex-col">
        {comments.map((c) => (
          <li key={c.id} className={`flex gap-2.5 py-3 ${c.role === "COUNSELOR" ? "glass my-1 rounded-[18px] px-3" : ""}`}>
            <Avatar name={c.avatar} size={30} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
                <span className="text-muted">{shownName(t, c)}</span>
                {c.byAuthor && <span className="rounded-full bg-[var(--chip-on)] px-1.5 text-[12px] text-tab ring-1 ring-[var(--line)]">{t.community.post.author}</span>}
                {c.role !== "USER" && (
                  <span className={`rounded-full bg-[var(--chip-on)] px-1.5 py-0.5 text-[12px] ${c.role === "COUNSELOR" ? "text-accent" : "text-tab"}`}>
                    {t.community.detail.roles[c.role]}
                  </span>
                )}
                {c.status === "PENDING" && <span className="text-[12px] text-accent">{t.community.detail.pendingComment}</span>}
              </div>
              {c.replyTo && (
                <p className="border-l-2 border-line pl-2 text-[12px] text-soft">
                  {shownName(t, c.replyTo)}：{c.replyTo.excerpt}
                </p>
              )}
              {c.replyToRemoved && <p className="border-l-2 border-line pl-2 text-[12px] text-soft">{t.community.detail.removedQuote}</p>}
              <p className="whitespace-pre-wrap text-[14px] leading-6">{c.body}</p>
              {c.helpful && (
                <span className="flex items-center gap-1 self-start rounded-full bg-[var(--chip-on)] px-2 py-0.5 text-[12px] text-accent ring-1 ring-[var(--line)]">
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
                  <button type="button" onClick={() => onRemove(c.id)} className="min-h-8">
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
  onSent: (sent: CommentView) => void;
  onBookmark: () => void;
  onComments: () => void;
}) {
  const { t, locale } = useI18n();
  const c = answered[locale];
  const [text, setText] = useState("");
  // 从哪一句开头接着写；只有开头、没有自己的话时不能发送
  const [opener, setOpener] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [certified, setCertified] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needNick, setNeedNick] = useState(false);
  const [busy, setBusy] = useState(false);
  const replyTo = composing?.replyTo ?? null;
  // 回应别人的求助或树洞时，按作者想要的给几句开头；回复某条评论、作者自己补充时不给
  const want = post.mine || replyTo ? null : (post.want ?? (post.kind === "HOLE" ? "LISTEN" : null));
  const unfinished = opener !== null && text.trim() === opener.trim();
  const shownCount = post.comments.filter((x) => x.status === "VISIBLE" && !x.followUp).length;

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const sent = await api<CommentView>(`/community/posts/${post.id}/comments`, { method: "POST", body: { body: text.trim(), replyTo: replyTo?.id ?? null, certified } });
      setText("");
      setOpener(null);
      onSent(sent);
    } catch (e) {
      // 第一次回应前要先设社区昵称：就地设置，设好后再点发送即可
      if (e instanceof ApiError && e.code === "NICKNAME_REQUIRED") setNeedNick(true);
      else setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-dock fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[540px] border-t border-line bg-[var(--bg)]/95 px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md">
      {composing ? (
        <div className="flex flex-col gap-2">
          {replyTo && <span className="text-[12px] text-muted">{fmt(t.community.detail.replyTo, { name: shownName(t, replyTo) })}</span>}
          {want && <p className="text-[13px] leading-5 text-muted">{c.hint[want]}</p>}
          {/* 用户刚点了输入栏，直接进入输入 */}
          <textarea ref={field} autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder={t.community.detail.commentPh} className="field resize-none" />
          {want && !text.trim() && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] text-soft">{c.start}</span>
              {/* 手机上排成一行左右滑，给键盘留地方。开头用帖子的语言，因为看的人是发帖的人 */}
              <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 py-0.5 [scrollbar-width:none] sm:flex-wrap">
                {openers[post.lang][want].map((line) => (
                  <button
                    key={line}
                    type="button"
                    lang={post.lang}
                    onClick={() => {
                      setText(line);
                      setOpener(line);
                      field.current?.focus();
                    }}
                    className="min-h-9 shrink-0 rounded-full bg-[var(--chip-on)] px-3.5 text-[13px] whitespace-nowrap ring-1 ring-[var(--line)]"
                  >
                    {line.trim().replace(/[，、：:]$/, "")}…
                  </button>
                ))}
              </div>
            </div>
          )}
          {unfinished && <p className="text-[12px] text-soft">{c.goOn}</p>}
          {post.canCertifiedReply && (
            <label className="flex items-start gap-2 text-[13px]">
              <input type="checkbox" checked={certified} onChange={(e) => setCertified(e.target.checked)} className="mt-0.5 size-5 accent-[var(--tab-active)]" />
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
            <button type="button" disabled={busy || needNick || !text.trim() || unfinished} onClick={send} className="btn-primary !min-h-10 !px-5 !text-[14px]">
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
              {post.status !== "PUBLISHED" || post.expired ? "" : post.care === "PAUSED" ? caring[locale].care.paused : post.kind === "HOLE" ? t.community.hole.reactionsOnly : ""}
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

function ReportBox({ target, onSafety, onClose }: { target: Target; onSafety: () => void; onClose: () => void }) {
  const { t, locale } = useI18n();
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
          <button type="button" onClick={onSafety} className="flex min-h-11 items-center gap-2 rounded-[12px] bg-[var(--chip-on)] px-3 text-left text-[13px] font-semibold">
            <Icon name="lifebuoy" size={16} className="shrink-0 text-danger" />
            <span className="flex-1">{caring[locale].safety.fromReport}</span>
            <Icon name="chevronRight" size={15} className="shrink-0 text-soft" />
          </button>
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
