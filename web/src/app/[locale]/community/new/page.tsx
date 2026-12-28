"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { holeColor } from "@/components/community/PostTile";
import { NicknameForm } from "@/components/community/NicknameForm";
import { ResultCard } from "@/components/community/ResultCard";
import { Icon } from "@/components/icons";
import { emptyText, reminderOff } from "@/components/journal/parts";
import { TopBar } from "@/components/shell/TopBar";
import { Avatar, Chip, Notice, Segmented } from "@/components/ui";
import { answered } from "@/i18n/answered";
import { caring } from "@/i18n/caring";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { selectedShare } from "@/lib/divination";
import { parse, scratch, useApi, useBrowserValue, useFormRound, useOnLeave } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import {
  MOODS,
  SESSION_LANGS,
  errorText,
  newRequestId,
  shownName,
  useQuery,
  type CommunityMeta,
  type CommunityProfile,
  type Direction,
  type Mood,
  type PostKind,
  type PostView,
  type ReplyMode,
  type SessionLang,
  type ShareDraft,
  type SharedCard,
  type TopicCode,
} from "@/lib/talk";
import { uuid } from "@/lib/uuid";

type Visibility = "PUBLIC" | "DAY" | "PRIVATE";

type Draft = {
  board: Direction | null;
  kind: PostKind;
  want: "LISTEN" | "ADVICE" | "SIMILAR" | null;
  tags: string[];
  lang: SessionLang;
  title: string;
  body: string;
  /** 收到第一条回应时另发一封邮件 */
  mailReply: boolean;
  // 以下只用于树洞
  mood: Mood | null;
  replyMode: ReplyMode;
  anonymous: boolean;
  anonName: string;
  visibility: Visibility;
};

type Result = { id: number; status: string; reviewReason: string | null; crisis: boolean };

const KINDS: PostKind[] = ["HOLE", "HELP", "SHARE"];

/** 匿名名：头像编号加 1 到 99 的数字，发布时服务端沿用预览里这个 */
function randomAnon(avatars: string[]): string {
  const list = avatars.length ? avatars : ["moon"];
  return `${list[Math.floor(Math.random() * list.length)]}-${1 + Math.floor(Math.random() * 99)}`;
}

/**
 * 发帖（PRD F07 发帖预览）：先选帖子类型（树洞、问答求助、经验分享），再选板块和话题，确认原文语言、标题和正文，预览后发布。
 * 树洞另选心情、想收到什么、显示名和谁能看到；“仅自己”不发到社区，带着文字去写心事。
 * 同一次发布重试只创建一帖（requestId）。从结果页进入时附上结果卡，可以去掉。?edit=id 修改已有帖子，?kind=HOLE 直接写树洞，
 * ?mood= 带上今日心情。?topic= 回答每日话题：不选类型、板块和心情，默认匿名、收回应。
 */
export default function NewPostPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const query = useQuery();
  const editId = query?.get("edit") ?? null;
  const kindParam = query?.get("kind");
  const profile = useApi<CommunityProfile | undefined>(user ? "/community/profile" : null, locale);
  const meta = useApi<CommunityMeta>("/community/meta", locale);
  const editing = useApi<PostView>(editId ? `/community/posts/${editId}` : null, locale);
  const shareRaw = useBrowserValue(() => scratch.raw("communityCard"));
  const [nick, setNick] = useState<CommunityProfile | null>(null);
  const [round, done] = useFormRound();

  const me = nick ?? profile.data ?? null;
  const ready2 = query !== undefined && shareRaw !== undefined && meta.data && (!editId || editing.data);
  const share = selectedShare(query, parse<ShareDraft>(shareRaw));
  const asked = query?.get("topic");
  const topic = !editId && asked && Object.hasOwn(caring[locale].topic.questions, asked) ? (asked as TopicCode) : null;
  const mood = MOODS.find((m) => m === query?.get("mood")) ?? null;
  const initialKind: PostKind = topic ? "HOLE" : kindParam === "HOLE" || kindParam === "SHARE" ? kindParam : share ? "SHARE" : "HELP";

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={editId ? t.community.detail.edit : topic ? caring[locale].topic.title : t.community.new} backHref={href(topic ? `/community/topic?topic=${topic}` : "/community")} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <div className="mt-8 flex flex-col items-center gap-4 text-center">
            <p className="text-[14px] text-muted">{t.community.loginFirst}</p>
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", topic ? `/community/new?topic=${topic}` : "/community/new")} className="btn-primary">
              {t.login.submit}
            </Link>
          </div>
        )}
        {user && profile.data === undefined && !profile.loading && !nick && <NicknameForm current={null} onSaved={setNick} />}
        {user && me && ready2 && <Composer key={[query, user.id, round, editing.data?.version].join()} onSaved={done} meta={meta.data!} profile={me} edit={editing.data ?? null} share={topic ? null : share} initialKind={initialKind} mood={mood} topic={topic ?? editing.data?.topic ?? null} />}
      </div>
    </main>
  );
}

function Composer({
  meta,
  profile,
  edit,
  share,
  initialKind,
  mood,
  topic,
  onSaved,
}: {
  meta: CommunityMeta;
  profile: CommunityProfile;
  edit: PostView | null;
  share: ShareDraft | null;
  initialKind: PostKind;
  mood: Mood | null;
  topic: TopicCode | null;
  onSaved: () => void;
}) {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() =>
    edit
      ? {
          board: edit.board,
          kind: edit.kind,
          want: edit.want,
          tags: edit.tags,
          lang: edit.lang,
          title: edit.title,
          body: edit.body,
          mailReply: false,
          mood: edit.mood,
          replyMode: edit.replyMode ?? "REACTIONS",
          anonymous: edit.anonName !== null,
          anonName: edit.anonName ?? "",
          visibility: edit.visibility,
        }
      : {
          board: meta.boards[0]?.code ?? null,
          kind: initialKind,
          want: "LISTEN",
          tags: [],
          lang: locale as SessionLang,
          title: "",
          body: "",
          mailReply: false,
          mood: topic ? null : mood,
          replyMode: topic ? "REPLIES" : "REACTIONS",
          anonymous: true,
          anonName: randomAnon(meta.avatars),
          visibility: "PUBLIC",
        },
  );
  // 附上最近一次分享的结果卡。修改帖子时不能换结果卡，原来附的那张保持不变
  const [removed, removeCard] = useState(false);
  useOnLeave(() => removeCard(false));
  const card = edit || removed ? null : share;
  const [requestId] = useState(newRequestId);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const hole = draft.kind === "HOLE";
  // 只收共鸣的树洞没有回应，存为心事的不发到社区，都不问要不要邮件
  const takesReplies = !hole || (draft.replyMode === "REPLIES" && draft.visibility !== "PRIVATE");
  const board = meta.boards.find((b) => b.code === draft.board);
  // 预览里的结果卡由服务端按正式发布的方式生成，分数、次数都和公开后看到的一样
  const attached = !hole && card ? new URLSearchParams(card.kind === "QUIZ" ? { kind: "QUIZ", attemptId: String(card.attemptId) } : { kind: "TAROT", ...(card.theme && { theme: card.theme }) }) : null;
  const shared = useApi<SharedCard>(preview && attached ? `/community/card?${attached}` : null, locale);
  const shownCard = edit ? edit.card : shared.data;
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const toggleTag = (g: string) =>
    set({ tags: draft.tags.includes(g) ? draft.tags.filter((x) => x !== g) : draft.tags.length < 3 ? [...draft.tags, g] : draft.tags });
  const valid = hole
    ? Boolean(draft.board && (draft.mood || topic) && draft.body.trim().length >= 2 && draft.title.trim().length <= 60)
    : Boolean(draft.board && draft.tags.length > 0 && draft.title.trim().length >= 4 && draft.body.trim().length >= 10 && (draft.kind === "SHARE" || draft.want));
  const shown = hole && draft.anonymous ? { nickname: null, anonName: draft.anonName } : { nickname: profile.nickname, anonName: null };
  const shownAvatar = hole && draft.anonymous ? draft.anonName.split("-")[0] : profile.avatar;

  /** “仅自己”：不发到社区，把文字带去写心事（心事页可以再改、再保存） */
  const toJournal = () => {
    scratch.set("journalDraft", { text: { ...emptyText, title: draft.title.trim(), feeling: draft.body.trim() }, reminder: reminderOff, clientKey: uuid() });
    router.push(href("/journal/new"));
  };

  const publish = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = edit
        ? await api<Result>(`/community/posts/${edit.id}`, { method: "PUT", body: { title: draft.title, body: draft.body, tags: draft.tags } })
        : await api<Result>("/community/posts", {
            method: "POST",
            locale,
            body: {
              requestId,
              board: draft.board,
              kind: draft.kind,
              want: draft.kind === "HELP" ? draft.want : null,
              lang: draft.lang,
              title: draft.title,
              body: draft.body,
              tags: draft.tags,
              card: !hole && card ? (card.kind === "TAROT" ? { kind: "TAROT", theme: card.theme } : { kind: "QUIZ", attemptId: card.attemptId }) : null,
              mood: hole ? draft.mood : null,
              replyMode: hole ? draft.replyMode : null,
              anonymous: hole && draft.anonymous,
              anonName: hole && draft.anonymous ? draft.anonName : null,
              visibility: hole ? draft.visibility : null,
              mailReply: takesReplies && draft.mailReply,
              topic,
            },
          });
      onSaved();
      scratch.remove("communityCard");
      if (res.status === "PUBLISHED" && !res.crisis) router.replace(href(`/community/p/${res.id}`));
      else setResult(res);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    const published = result.status === "PUBLISHED";
    return (
      <div className="mt-4 flex flex-col gap-4">
        {result.crisis ? (
          <>
            <Notice tone="accent">{published ? t.community.compose.crisisPublished : t.community.compose.crisisPending}</Notice>
            <HelpResources compact />
          </>
        ) : (
          <Notice tone="accent">{result.status === "REVISION_PENDING" ? t.community.form.revisionPending : t.community.form.pending}</Notice>
        )}
        <Link href={href(published ? `/community/p/${result.id}` : "/community/me")} className="btn-primary self-center">
          {published ? t.community.compose.viewPost : t.community.me.posts}
        </Link>
      </div>
    );
  }

  if (preview) {
    const c = hole ? holeColor(draft.mood, false) : null;
    return (
      <div className="flex flex-col gap-4">
        <article className="glass flex flex-col gap-3 rounded-[22px] p-5">
          <div className="flex items-center gap-2 text-[13px] text-muted">
            <Avatar name={shownAvatar} size={28} />
            <span className="font-medium text-ink">{shownName(t, shown)}</span>
            <span>· {t.langs[draft.lang]}</span>
          </div>
          {hole && draft.mood && c && (
            <span style={{ background: c.bg, color: c.fg }} className="self-start rounded-full px-2.5 py-0.5 text-[12px]">
              {t.community.kinds.HOLE} · {t.community.moods[draft.mood]}
            </span>
          )}
          {topic && <p className="text-[14px] leading-6 text-muted">{caring[locale].topic.questions[topic]}</p>}
          {draft.title.trim() && <h2 className="serif text-[20px] font-bold">{draft.title}</h2>}
          <p className="whitespace-pre-wrap text-[15px] leading-7">{draft.body}</p>
          {draft.tags.length > 0 && <p className="text-[12px] text-tab">{draft.tags.map((g) => `#${(t.tags as Record<string, string>)[g]}`).join(" ")}</p>}
          {hole && !edit && (
            <p className="text-[12px] text-soft">
              {t.community.hole.modes[draft.replyMode]} · {t.community.hole.vis[draft.visibility]}
            </p>
          )}
          {!hole && shownCard && <ResultCard card={shownCard} preview />}
          {shared.loading && <p role="status" className="text-[13px] text-muted">{t.common.loading}</p>}
          {shared.error && (
            <Notice tone="danger">
              {errorText(t, shared.error)}
              <button type="button" onClick={shared.reload} className="min-h-11 px-3 underline">{t.common.retry}</button>
            </Notice>
          )}
        </article>
        <Notice>{hole && draft.anonymous ? t.community.hole.anonHint : t.community.form.privacy}</Notice>
        {err && <Notice tone="danger">{err}</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setPreview(false)} className="btn-ghost glass">
            {t.community.form.edit}
          </button>
          <button type="button" disabled={busy || (attached !== null && !shared.data)} onClick={publish} className="btn-primary">
            {busy ? t.community.form.publishing : t.community.form.publish}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {topic && <h2 className="serif text-[20px] font-semibold leading-8 break-keep [overflow-wrap:anywhere]">{caring[locale].topic.questions[topic]}</h2>}
      {!edit && !topic && (
        <div role="radiogroup" aria-label={t.community.form.kind} className="grid grid-cols-3 gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={draft.kind === k}
              onClick={() => set({ kind: k })}
              className={`flex min-h-20 flex-col items-start justify-between gap-1 rounded-[18px] px-3 py-2.5 text-left transition ${
                draft.kind === k ? "glass-strong ring-2 ring-[var(--tab-active)]" : "glass"
              }`}
            >
              <span className="text-[15px] font-semibold">{t.community.kinds[k]}</span>
              <span className="text-[12px] leading-4 text-muted">{t.community.compose.kindHints[k]}</span>
            </button>
          ))}
        </div>
      )}

      {!edit && !topic && (
        <Field label={t.community.form.board}>
          {meta.boards.map((b) => (
            <Chip key={b.code} active={draft.board === b.code} onClick={() => set({ board: b.code, tags: [] })}>
              {t.directions[b.code]}
            </Chip>
          ))}
        </Field>
      )}

      {hole && !edit && !topic && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] text-muted">{t.community.hole.mood}</span>
          <div className="flex flex-wrap gap-1.5">
            {MOODS.map((m) => {
              const c = holeColor(m, false);
              const on = draft.mood === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ mood: m })}
                  style={{ background: c.bg, color: c.fg }}
                  className={`min-h-9 rounded-full px-3.5 text-[13px] transition ${on ? "font-semibold ring-2 ring-[var(--tab-active)]" : "opacity-80"}`}
                >
                  {t.community.moods[m]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {draft.kind === "HELP" && !edit && (
        <Field label={t.community.form.want}>
          {(["LISTEN", "ADVICE", "SIMILAR"] as const).map((w) => (
            <Chip key={w} active={draft.want === w} onClick={() => set({ want: w })}>
              {t.community.wants[w]}
            </Chip>
          ))}
        </Field>
      )}

      {hole ? (
        <>
          <label className="flex flex-col gap-1 text-[14px] text-muted">
            {t.community.form.body}
            <textarea value={draft.body} maxLength={2000} rows={6} onChange={(e) => set({ body: e.target.value })} placeholder={topic ? caring[locale].topic.placeholder : t.community.hole.bodyPh} className="field resize-y text-ink" />
          </label>
          {!topic && (
            <label className="flex flex-col gap-1 text-[14px] text-muted">
              {t.community.hole.title}
              <input value={draft.title} maxLength={60} onChange={(e) => set({ title: e.target.value })} className="field text-ink" />
            </label>
          )}
        </>
      ) : (
        <>
          <label className="flex flex-col gap-1 text-[14px] text-muted">
            {t.community.form.title}
            <input value={draft.title} maxLength={60} onChange={(e) => set({ title: e.target.value })} placeholder={t.community.form.titlePh} className="field text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-[14px] text-muted">
            {t.community.form.body}
            <textarea value={draft.body} maxLength={4000} rows={8} onChange={(e) => set({ body: e.target.value })} placeholder={t.community.form.bodyPh} className="field resize-y text-ink" />
          </label>
        </>
      )}

      {!topic && (
        <Field label={hole ? t.community.hole.tagsOptional : t.community.form.tags}>
          {board?.tags.map((g) => (
            <Chip key={g} active={draft.tags.includes(g)} onClick={() => toggleTag(g)}>
              # {(t.tags as Record<string, string>)[g] ?? g}
            </Chip>
          ))}
        </Field>
      )}

      {!edit && (
        <label className="flex items-center gap-3 text-[14px]">
          <span className="w-20 shrink-0 text-muted">{t.community.form.lang}</span>
          <select value={draft.lang} onChange={(e) => set({ lang: e.target.value as SessionLang })} className="field !min-h-10 !py-1.5">
            {SESSION_LANGS.map((l) => (
              <option key={l} value={l}>
                {t.langs[l]}
              </option>
            ))}
          </select>
        </label>
      )}

      {hole && !edit && (
        <div className="glass flex flex-col gap-4 rounded-[20px] p-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[14px] text-muted">{t.community.hole.replyMode}</span>
            <Segmented
              label={t.community.hole.replyMode}
              value={draft.replyMode}
              onChange={(v) => set({ replyMode: v })}
              options={(["REACTIONS", "REPLIES"] as const).map((v) => ({ value: v, label: t.community.hole.modes[v] }))}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[14px] text-muted">{t.community.hole.display}</span>
            <Segmented
              label={t.community.hole.display}
              value={draft.anonymous ? "anon" : "nick"}
              onChange={(v) => set({ anonymous: v === "anon" })}
              options={[
                { value: "anon", label: t.community.hole.byAnon },
                { value: "nick", label: t.community.hole.byNickname },
              ]}
            />
            <div className="flex items-center gap-2 px-1 pt-1 text-[14px]">
              <Avatar name={shownAvatar} size={24} />
              <span className="flex-1 font-medium">{shownName(t, shown)}</span>
              {draft.anonymous && (
                <button type="button" onClick={() => set({ anonName: randomAnon(meta.avatars) })} className="flex min-h-9 items-center gap-1 text-[13px] text-tab">
                  <Icon name="refresh" size={15} />
                  {t.community.hole.reroll}
                </button>
              )}
            </div>
            {draft.anonymous && <p className="px-1 text-[12px] leading-5 text-soft">{t.community.hole.anonHint}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[14px] text-muted">{t.community.hole.visibility}</span>
            <Segmented
              label={t.community.hole.visibility}
              value={draft.visibility}
              onChange={(v) => set({ visibility: v })}
              options={(["PUBLIC", "DAY", "PRIVATE"] as const).map((v) => ({ value: v, label: t.community.hole.vis[v] }))}
            />
            {draft.visibility === "PRIVATE" && <p className="px-1 text-[12px] leading-5 text-soft">{t.community.hole.privateHint}</p>}
          </div>
        </div>
      )}

      {!edit && takesReplies && (
        <label className="flex items-start gap-3 px-1 text-[14px]">
          <input type="checkbox" checked={draft.mailReply} onChange={(e) => set({ mailReply: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-[var(--tab-active)]" />
          <span className="flex flex-col leading-6">
            {answered[locale].mail}
            <span className="text-[12px] leading-5 text-soft">{answered[locale].mailHint}</span>
          </span>
        </label>
      )}

      <p className="text-[12px] leading-5 text-soft">{t.community.form.privacy}</p>
      {!hole && card && (
        <div className="glass flex items-center gap-3 rounded-[18px] px-4 py-3">
          <Icon name="cards" size={20} />
          <span className="flex flex-1 flex-col text-[13px]">
            <span className="text-muted">{t.community.form.card}</span>
            <span className="font-medium">
              {card.kind === "TAROT" ? t.community.card.tarot : t.community.card.quiz} · {card.label}
            </span>
          </span>
          <button type="button" onClick={() => { scratch.remove("communityCard"); removeCard(true); }} className="min-h-9 text-[13px] text-soft">
            {t.community.form.removeCard}
          </button>
        </div>
      )}
      <p className="text-[12px] leading-5 text-soft">{t.community.rules}</p>
      {hole && draft.visibility === "PRIVATE" && !edit ? (
        <button type="button" disabled={draft.body.trim().length < 1} onClick={toJournal} className="btn-primary w-full">
          {t.community.hole.toJournal}
        </button>
      ) : (
        <button type="button" disabled={!valid} onClick={() => setPreview(true)} className="btn-primary w-full">
          {t.community.form.preview}
        </button>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[14px] text-muted">{label}</span>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}
