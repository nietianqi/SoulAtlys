"use client";
import { ReaderPanel } from "@/components/divination/ReaderPanel";
import { features } from "@/lib/stage";

import Link from "next/link";
import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { Chip, Notice, SectionTitle } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { MODERATION_REASONS, SESSION_LANGS, errorText, formatSlot, reasonText, yen, type SessionLang } from "@/lib/talk";

type QueuePost = { id: number; board: string; lang: SessionLang; kind: string; title: string; body: string; nickname: string; status: string; reason: string | null; createdAt: string };
type Queue = {
  posts: QueuePost[];
  revisions: { id: number; postId: number; lang: SessionLang; title: string; body: string; reason: string | null; createdAt: string }[];
  comments: { id: number; postId: number; lang: SessionLang; body: string; nickname: string; createdAt: string }[];
  reports: { id: number; caseNo: string; targetType: string; targetId: number; postId: number | null; reason: string; note: string | null; excerpt: string; createdAt: string }[];
  zeroReply: QueuePost[];
};
type NoShow = { code: string; kind: string; startsAt: string; absentParty: "USER" | "PROVIDER" | "BOTH"; price: number };

/** 运营后台的最小版本（PRD F12）：版主按原文语言处理社区待审和举报，客服核实缺席 */
export default function OpsPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const roles = useApi<{ moderator: boolean; support: boolean }>(user ? "/ops/me" : null, locale);

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.ops.title} backHref={href("/me")} />
      <div className="flex flex-col gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/ops")} className="btn-primary mt-8 self-center">
            {t.login.submit}
          </Link>
        )}
        {roles.error && <Notice tone="danger">{roles.error.status === 403 ? t.ops.forbidden : errorText(t, roles.error)}</Notice>}
        {roles.data?.moderator && <Moderation />}
        {roles.data?.support && <NoShows />}
        {roles.data?.support && features.readerPilot && <ReaderPanel queue />}
      </div>
    </main>
  );
}

function Moderation() {
  const { t, href, locale } = useI18n();
  const [lang, setLang] = useState<SessionLang | null>(null);
  const queue = useApi<Queue>(`/ops/community${lang ? `?lang=${lang}` : ""}`, locale);
  const [err, setErr] = useState<string | null>(null);
  // 驳回、下架、举报成立要先选原因（会告诉作者），选好后再提交
  const [asking, setAsking] = useState<{ path: string; action: string } | null>(null);
  const q = queue.data;

  const send = async (path: string, action: string, reason: string | null) => {
    setErr(null);
    setAsking(null);
    try {
      await api(path, { method: "POST", body: { action, reason } });
      queue.reload();
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  /** 一条待处理内容的操作按钮；positive 的动作直接提交，其余先选原因 */
  const actions = (path: string, list: { action: string; label: string; positive?: boolean }[]) => (
    <>
      {list.map((a) => (
        <Btn key={a.action} danger={!a.positive} onClick={() => (a.positive ? send(path, a.action, null) : setAsking({ path, action: a.action }))}>
          {a.label}
        </Btn>
      ))}
      {asking?.path === path && (
        <div className="flex w-full flex-col gap-2 pt-1">
          <span className="text-[12px] text-muted">{t.ops.pickReason}</span>
          <div className="flex flex-wrap gap-1.5">
            {MODERATION_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => send(path, asking.action, r)}
                className="min-h-8 rounded-full bg-[var(--chip-on)] px-2.5 text-[12px]"
              >
                {reasonText(t, r)}
              </button>
            ))}
            <button type="button" onClick={() => setAsking(null)} className="min-h-8 px-2 text-[12px] text-soft">
              {t.common.cancel}
            </button>
          </div>
        </div>
      )}
    </>
  );

  const flag = (r: string | null) => reasonText(t, r);

  return (
    <section className="flex flex-col gap-4">
      <SectionTitle>{t.ops.community}</SectionTitle>
      <div className="flex gap-1 overflow-x-auto">
        <Chip active={lang === null} onClick={() => setLang(null)}>
          {t.community.allLangs}
        </Chip>
        {SESSION_LANGS.map((l) => (
          <Chip key={l} active={lang === l} onClick={() => setLang(l)}>
            {t.langs[l]}
          </Chip>
        ))}
      </div>
      {err && <Notice tone="danger">{err}</Notice>}
      {q && q.posts.length + q.revisions.length + q.comments.length + q.reports.length === 0 && <Notice>{t.ops.empty}</Notice>}

      {q && q.posts.length > 0 && (
        <Group title={t.ops.posts}>
          {q.posts.map((p) => (
            <Item key={p.id} meta={`${t.langs[p.lang]} · ${p.nickname} · ${flag(p.reason)}`} title={p.title} body={p.body}>
              {actions(`/ops/posts/${p.id}`, [
                { action: "APPROVE", label: t.ops.approve, positive: true },
                { action: "REJECT", label: t.ops.reject },
                { action: "REMOVE", label: t.ops.remove },
              ])}
            </Item>
          ))}
        </Group>
      )}
      {q && q.revisions.length > 0 && (
        <Group title={t.ops.revisions}>
          {q.revisions.map((r) => (
            <Item key={r.id} meta={`${t.langs[r.lang]} · ${flag(r.reason)}`} title={r.title} body={r.body}>
              {actions(`/ops/revisions/${r.id}`, [
                { action: "APPROVE", label: t.ops.approve, positive: true },
                { action: "REJECT", label: t.ops.reject },
              ])}
            </Item>
          ))}
        </Group>
      )}
      {q && q.comments.length > 0 && (
        <Group title={t.ops.comments}>
          {q.comments.map((c) => (
            <Item key={c.id} meta={`${t.langs[c.lang]} · ${c.nickname}`} body={c.body} link={href(`/community/p/${c.postId}`)}>
              {actions(`/ops/comments/${c.id}`, [
                { action: "APPROVE", label: t.ops.approve, positive: true },
                { action: "REMOVE", label: t.ops.remove },
              ])}
            </Item>
          ))}
        </Group>
      )}
      {q && q.reports.length > 0 && (
        <Group title={t.ops.reports}>
          {q.reports.map((r) => (
            <Item
              key={r.id}
              meta={`${r.caseNo} · ${reasonText(t, r.reason)}`}
              body={`${r.excerpt}${r.note ? `\n— ${r.note}` : ""}`}
              link={r.postId ? href(`/community/p/${r.postId}`) : undefined}
            >
              {actions(`/ops/reports/${r.id}`, [
                { action: "UPHOLD", label: t.ops.uphold },
                { action: "DISMISS", label: t.ops.dismiss, positive: true },
              ])}
            </Item>
          ))}
        </Group>
      )}
      {q && q.zeroReply.length > 0 && (
        <Group title={t.ops.zero}>
          {q.zeroReply.map((p) => (
            <Link key={p.id} href={href(`/community/p/${p.id}`)} className="glass rounded-[16px] px-4 py-2 text-[14px]">
              {p.title}
              <span className="ml-2 text-[12px] text-soft">
                {t.langs[p.lang]} · {formatSlot(p.createdAt, locale)}
              </span>
            </Link>
          ))}
        </Group>
      )}
    </section>
  );
}

function NoShows() {
  const { t, locale } = useI18n();
  const list = useApi<NoShow[]>("/ops/no-shows", locale);
  const [err, setErr] = useState<string | null>(null);
  const resolve = async (code: string, finding: string) => {
    setErr(null);
    try {
      await api(`/ops/no-shows/${code}`, { method: "POST", body: { finding } });
      list.reload();
    } catch (e) {
      setErr(errorText(t, e));
    }
  };
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{t.ops.noShows}</SectionTitle>
      {err && <Notice tone="danger">{err}</Notice>}
      {list.data?.length === 0 && <Notice>{t.ops.empty}</Notice>}
      {list.data?.map((n) => (
        <Item key={n.code} meta={`${n.code} · ${formatSlot(n.startsAt, locale)} · ¥${yen(n.price, locale)}`} body={fmt(t.ops.absent, { party: t.ops.parties[n.absentParty] })}>
          {(["USER_ABSENT", "PROVIDER_ABSENT", "PLATFORM_FAULT"] as const).map((f) => (
            <Btn key={f} danger={f !== "USER_ABSENT"} onClick={() => resolve(n.code, f)}>
              {t.ops.findings[f]}
            </Btn>
          ))}
        </Item>
      ))}
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[14px] font-semibold text-muted">{title}</h3>
      {children}
    </div>
  );
}

function Item({ meta, title, body, link, children }: { meta: string; title?: string; body: string; link?: string; children: React.ReactNode }) {
  return (
    <div className="glass flex flex-col gap-1.5 rounded-[18px] px-4 py-3">
      <span className="text-[12px] text-soft">{meta}</span>
      {title && <span className="font-semibold">{title}</span>}
      <p className="line-clamp-4 whitespace-pre-wrap text-[13px] leading-6">{body}</p>
      {link && (
        <Link href={link} className="text-[12px] text-tab">
          →
        </Link>
      )}
      <div className="flex flex-wrap gap-2 pt-1">{children}</div>
    </div>
  );
}

function Btn({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-9 rounded-full px-3 text-[13px] ring-1 ${danger ? "text-danger ring-current" : "text-tab ring-[var(--glass-border)]"}`}>
      {children}
    </button>
  );
}
