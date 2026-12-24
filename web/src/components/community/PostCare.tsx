"use client";

import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/ui";
import { caring } from "@/i18n/caring";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, useOnLeave } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { errorText, type Care, type CommentView, type PostView } from "@/lib/talk";

type Choice = "MORE" | "HELPED" | "PAUSED" | "OPEN";

// 每种状态下作者可以改成什么
const NEXT: Record<Care, Choice[]> = {
  WAITING: ["HELPED", "PAUSED"],
  ANSWERED: ["HELPED", "MORE", "PAUSED"],
  MORE: ["HELPED", "PAUSED"],
  HELPED: ["MORE", "PAUSED"],
  PAUSED: ["OPEN", "HELPED"],
};

/** 求助状态，所有人都能看到 */
export function CareBadge({ care }: { care: Care }) {
  const { locale } = useI18n();
  return (
    <span className={`flex items-center gap-1 self-start rounded-full bg-[var(--chip-on)] px-2.5 py-0.5 text-[12px] ring-1 ring-[var(--line)] ${care === "PAUSED" ? "text-muted" : care === "HELPED" ? "text-tab" : "text-accent"}`}>
      {care === "HELPED" && <Icon name="check" size={12} />}
      {caring[locale].care.status[care]}
    </span>
  );
}

/** 作者自己用的：改求助状态，写后来怎么样了。经验分享和话题回答没有这一栏 */
export function AuthorCare({ post: p, onChanged }: { post: PostView; onChanged: () => void }) {
  const { t, locale } = useI18n();
  const c = caring[locale];
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<CommentView | null>(null);
  useOnLeave(() => {
    setErr(null);
    setSent(null);
  });

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await work();
      onChanged();
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const send = () =>
    run(async () => {
      setSent(await api<CommentView>(`/community/posts/${p.id}/follow-ups`, { method: "POST", body: { body: text.trim() } }));
      setText("");
      setWriting(false);
    });

  return (
    <section className="glass flex flex-col gap-3 rounded-[18px] px-4 py-3.5">
      {p.companion && <p className="text-[13px] leading-5 text-accent">{c.care.companion}</p>}
      {p.care && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold">{c.care.now}</h2>
            <CareBadge care={p.care} />
          </div>
          <div className="flex flex-wrap gap-2">
            {NEXT[p.care].map((k) => (
              <button
                key={k}
                type="button"
                disabled={busy}
                onClick={() => run(() => api(`/community/posts/${p.id}/care`, { method: "PUT", body: { care: k } }))}
                className="min-h-11 rounded-full bg-[var(--chip-on)] px-4 text-[13px] ring-1 ring-[var(--line)]"
              >
                {c.care.set[k]}
              </button>
            ))}
          </div>
          <p className="text-[12px] leading-5 text-soft">{c.care.hint}</p>
        </div>
      )}
      {writing ? (
        <div className={`flex flex-col gap-2 ${p.care ? "border-t border-line pt-3" : ""}`}>
          <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
            {c.later.ask}
            <textarea autoFocus value={text} rows={3} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={c.later.placeholder} className="field resize-none font-normal" />
          </label>
          <p className="text-[12px] leading-5 text-soft">{c.later.hint}</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWriting(false)} className="btn-ghost glass !min-h-11 !px-4 !text-[14px]">
              {t.common.cancel}
            </button>
            <button type="button" disabled={busy || text.trim().length < 2} onClick={send} className="btn-primary !min-h-11 !px-5 !text-[14px]">
              {c.later.send}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setWriting(true)} className={`flex min-h-11 items-center gap-2 text-left text-[14px] ${p.care ? "border-t border-line pt-2" : ""}`}>
          <Icon name="pen" size={16} className="shrink-0" />
          <span className="flex-1">{c.later.nudge}</span>
          <Icon name="chevronRight" size={16} className="shrink-0 text-soft" />
        </button>
      )}
      {sent?.status === "PENDING" && <p role="status" className="text-[13px] text-accent">{c.later.sent}</p>}
      {sent?.crisis && <HelpResources compact />}
      {err && <p className="text-[13px] text-danger">{err}</p>}
    </section>
  );
}

/** 作者写的“后来”，放在正文下面，不混在回应里 */
export function FollowUps({ items, onRemove, onReport }: { items: CommentView[]; onRemove: (id: number) => void; onReport: (id: number) => void }) {
  const { t, locale } = useI18n();
  const { user } = useSession();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="later" className="flex flex-col gap-2 border-l-2 border-[var(--tab-active)] pl-3">
      <h2 id="later" className="text-[13px] font-semibold text-tab">
        {caring[locale].later.title}
      </h2>
      {items.map((c) => (
        <div key={c.id} className="flex flex-col">
          <p className="whitespace-pre-wrap text-[15px] leading-7">{c.body}</p>
          <div className="flex flex-wrap items-center gap-x-3 text-[12px] text-soft">
            <span>{formatDate(c.createdAt, locale)}</span>
            {c.status === "PENDING" && <span className="text-accent">{t.community.detail.pendingComment}</span>}
            {(c.mine || user) && (
              <button type="button" onClick={() => (c.mine ? onRemove(c.id) : onReport(c.id))} className="min-h-9">
                {c.mine ? t.common.delete : t.community.detail.report}
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

/**
 * 担心某个人的安全：和普通举报分开。先写明这里不能即时救援并给出 119、110，再告诉值班的人。
 * 没登录也能看到求助资源，只是不能提交。
 */
export function SafetyBox({ target, onLogin, onClose }: { target: { type: "POST" | "COMMENT"; id: number }; onLogin: () => void; onClose: () => void }) {
  const { t, locale } = useI18n();
  const c = caring[locale].safety;
  const { user } = useSession();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ caseNo: string }>("/community/reports", { method: "POST", body: { targetType: target.type, targetId: target.id, reason: "DANGER", note: note.trim() || null } });
      setDone(fmt(c.done, { caseNo: r.caseNo }));
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="safety" className="glass-strong flex flex-col gap-3 rounded-[20px] p-4">
      <div className="flex items-center gap-2">
        <Icon name="lifebuoy" size={20} className="shrink-0 text-danger" />
        <h2 id="safety" className="flex-1 font-semibold">
          {c.title}
        </h2>
        <button type="button" onClick={onClose} aria-label={t.common.cancel} className="-mr-2 flex size-11 items-center justify-center">
          <Icon name="close" size={18} />
        </button>
      </div>
      <p className="text-[14px] leading-6">{c.limit}</p>
      {done ? (
        <div role="status">
          <Notice tone="accent">{done}</Notice>
        </div>
      ) : (
        <>
          <p className="text-[13px] leading-6 text-muted">{c.tell}</p>
          {user && <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} aria-label={c.placeholder} placeholder={c.placeholder} className="field resize-none" />}
          {err && <p className="text-[13px] text-danger">{err}</p>}
          <button type="button" disabled={busy} onClick={user ? submit : onLogin} className="btn-primary !min-h-11 !text-[15px]">
            {user ? c.submit : t.login.submit}
          </button>
        </>
      )}
      <HelpResources compact />
    </section>
  );
}
