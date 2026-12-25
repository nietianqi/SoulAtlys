"use client";
import { Finance,ReviewProviders } from "@/components/talk/Operations";
import { usePrivateVisit } from "@/lib/hooks";
import { Companions, CommunityNumbers } from "@/components/ops/CommunityDesk";
import { QuizDesk } from "@/components/ops/QuizDesk";
import { SpeedDesk } from "@/components/ops/SpeedDesk";
import { StudyDesk } from "@/components/ops/StudyDesk";
import { VisitDesk } from "@/components/ops/VisitDesk";
import { ReaderPanel } from "@/components/divination/ReaderPanel";
import { features } from "@/lib/stage";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { Chip, Notice, SectionTitle } from "@/components/ui";
import { answered } from "@/i18n/answered";
import { caring } from "@/i18n/caring";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { MODERATION_REASONS, SESSION_LANGS, errorText, formatSlot, reasonText, yen, type Mode, type PostCard, type PostKind, type SessionLang } from "@/lib/talk";

type QueuePost = { id: number; board: string; lang: SessionLang; kind: string; title: string; body: string; nickname: string; status: string; reason: string | null; createdAt: string };
type Queue = {
  posts: QueuePost[];
  revisions: { id: number; postId: number; lang: SessionLang; title: string; body: string; reason: string | null; createdAt: string }[];
  comments: { id: number; postId: number; lang: SessionLang; body: string; nickname: string; createdAt: string }[];
  reports: { id: number; caseNo: string; targetType: string; targetId: number; postId: number | null; reason: string; note: string | null; excerpt: string; createdAt: string }[];
};
type Alert = { code: string; kind: string; mode: Mode; lang: SessionLang; providerName: string; startsAt: string; endsAt: string; live: boolean; count: number; firstAt: string; lastId: number };
type CommunityAlert = { id: number; postId: number; commentId: number | null; lang: SessionLang; title: string; text: string | null; open: boolean; firstAt: string; reported: boolean; note: string | null };
type WaitingPost = { id: number; kind: PostKind; want: PostCard["want"]; lang: SessionLang; title: string; excerpt: string; publishedAt: string; hours: number };
type NoShow = { code: string; kind: string; startsAt: string; absentParty: "USER" | "PROVIDER" | "BOTH"; price: number };

/** 运营后台的最小版本（PRD F12）：客服先处理会谈和社区里的危机提醒，再核实缺席、审核陪伴者；版主按原文语言处理社区待审和举报；两者都能看久等没人回应的内容和社区指标 */
export default function OpsPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const visit=usePrivateVisit();
  const scope=[user?.id,visit].join("-");
  const roles = useApi<{ moderator: boolean; support: boolean; finance:boolean; editor: boolean }>(ready && user ? "/ops/me" : null, locale, scope);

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
        {roles.data?.support && features.services && <Alerts />}
        {roles.data?.support && features.community && <CommunityAlerts />}
        {roles.data?.finance && features.services && <Finance key={"f"+scope}/>}
        {roles.data?.support && features.services && <ReviewProviders key={"r"+scope}/>}
        {(roles.data?.support || roles.data?.moderator) && features.community && <WaitingPosts />}
        {roles.data?.support && features.community && features.companions && <Companions key={"c"+scope} />}
        {roles.data?.moderator && <Moderation />}
        {(roles.data?.support || roles.data?.moderator) && features.community && features.communityStats && <CommunityNumbers />}
        {roles.data?.editor && <QuizDesk key={"q"+scope} />}
        {roles.data?.editor && features.study && <StudyDesk key={"study"+scope} />}
        {roles.data?.support && <NoShows />}
        {roles.data?.support && features.readerPilot && <ReaderPanel queue />}
        {roles.data && <VisitDesk key={"visits"+scope} />}
        {roles.data && <SpeedDesk key={"speed"+scope} />}
      </div>
    </main>
  );
}

/** 会谈里的危机提醒，放在最上面，每 15 秒更新一次 */
function Alerts() {
  const { t, locale } = useI18n();
  const list = useApi<Alert[]>("/ops/alerts", locale);
  const { reload } = list;
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(reload, 15_000);
    return () => window.clearInterval(id);
  }, [reload]);
  const handle = async (a: Alert, result: string) => {
    setErr(null);
    try {
      await api(`/ops/alerts/${a.code}`, { method: "POST", body: { result, lastId: a.lastId } });
    } catch (e) {
      setErr(errorText(t, e));
    }
    reload();
  };
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{t.ops.alerts}</SectionTitle>
      {(err || list.error) && <Notice tone="danger">{err ?? errorText(t, list.error)}</Notice>}
      {list.data?.length === 0 && <Notice>{t.ops.empty}</Notice>}
      {list.data && list.data.length > 0 && <Notice tone="danger">{t.ops.alertHint}</Notice>}
      {list.data?.map((a) => (
        <Item key={a.code} meta={[a.code, formatSlot(a.startsAt, locale), t.langs[a.lang], t.modes[a.mode], a.live && t.ops.alertLive].filter(Boolean).join(" · ")}
          body={fmt(t.ops.alertBody, { name: a.providerName, n: a.count, time: formatSlot(a.firstAt, locale) })}>
          {(["CONTACTED", "FOLLOWED", "NO_DANGER"] as const).map((r) => (
            <Btn key={r} onClick={() => handle(a, r)}>{t.ops.alertResults[r]}</Btn>
          ))}
        </Item>
      ))}
    </section>
  );
}

/** 社区里命中风险词、或有人担心安全的帖子和评论，每 15 秒更新一次。显示原文和举报人的补充，由值班的人判断 */
function CommunityAlerts() {
  const { t, href, locale } = useI18n();
  const c = answered[locale].ops;
  const list = useApi<CommunityAlert[]>("/ops/community/alerts", locale);
  const { reload } = list;
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(reload, 15_000);
    return () => window.clearInterval(id);
  }, [reload]);
  const handle = async (a: CommunityAlert, result: string) => {
    setErr(null);
    try {
      await api(`/ops/community/alerts/${a.id}`, { method: "POST", body: { result } });
    } catch (e) {
      setErr(errorText(t, e));
    }
    reload();
  };
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.alerts}</SectionTitle>
      {(err || list.error) && <Notice tone="danger">{err ?? errorText(t, list.error)}</Notice>}
      {list.data?.length === 0 && <Notice>{t.ops.empty}</Notice>}
      {list.data && list.data.length > 0 && <Notice tone="danger">{c.hint}</Notice>}
      {list.data?.map((a) => (
        <Item key={a.id} full meta={[a.reported && caring[locale].ops.reported, c.kinds[a.commentId === null ? "POST" : "COMMENT"], formatSlot(a.firstAt, locale), t.langs[a.lang], !a.open && a.text !== null && c.closed].filter(Boolean).join(" · ")}
          title={a.title} body={[a.text ?? c.deleted, a.note && fmt(caring[locale].ops.note, { note: a.note })].filter(Boolean).join("\n\n")} link={a.open ? href(`/community/p/${a.postId}`) : undefined} linkText={c.open}>
          {(["CONTACTED", "REPLIED", "NO_DANGER"] as const).map((r) => (
            <Btn key={r} onClick={() => handle(a, r)}>{c.results[r]}</Btn>
          ))}
        </Item>
      ))}
    </section>
  );
}

/** 还没有人回应的求助帖和愿意收回应的树洞，等得最久的在前 */
function WaitingPosts() {
  const { t, href, locale } = useI18n();
  const c = answered[locale].ops;
  const [lang, setLang] = useState<SessionLang | null>(null);
  const list = useApi<WaitingPost[]>(`/ops/community/waiting${lang ? `?lang=${lang}` : ""}`, locale);
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.waiting}</SectionTitle>
      <LangFilter value={lang} onChange={setLang} />
      {list.error && <Notice tone="danger">{errorText(t, list.error)}</Notice>}
      {list.data?.length === 0 && <Notice>{t.ops.empty}</Notice>}
      {list.data?.map((p) => (
        <Link key={p.id} href={href(`/community/p/${p.id}`)} className="glass flex flex-col gap-0.5 rounded-[16px] px-4 py-2.5 text-[14px]">
          <span className="line-clamp-2">{p.title || p.excerpt}</span>
          <span className="text-[12px] text-soft">
            {[p.want ? t.community.wants[p.want] : t.community.kinds[p.kind], t.langs[p.lang], formatSlot(p.publishedAt, locale), p.hours < 72 && fmt(c.hours, { n: p.hours })].filter(Boolean).join(" · ")}
          </span>
        </Link>
      ))}
    </section>
  );
}

function LangFilter({ value, onChange }: { value: SessionLang | null; onChange: (lang: SessionLang | null) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
      <Chip active={value === null} onClick={() => onChange(null)}>
        {t.community.allLangs}
      </Chip>
      {SESSION_LANGS.map((l) => (
        <Chip key={l} active={value === l} onClick={() => onChange(l)}>
          {t.langs[l]}
        </Chip>
      ))}
    </div>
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
      <LangFilter value={lang} onChange={setLang} />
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
          {q.reports.some((r) => r.reason === "DANGER") && <Notice tone="danger">{caring[locale].ops.keepHint}</Notice>}
          {q.reports.map((r) => (
            <Item
              key={r.id}
              meta={`${r.caseNo} · ${reasonText(t, r.reason)}`}
              body={`${r.excerpt}${r.note ? `\n— ${r.note}` : ""}`}
              link={r.postId ? href(`/community/p/${r.postId}`) : undefined}
            >
              {actions(`/ops/reports/${r.id}`, [
                ...(r.reason === "DANGER" ? [{ action: "KEEP", label: caring[locale].ops.keep, positive: true }] : []),
                { action: "UPHOLD", label: t.ops.uphold },
                { action: "DISMISS", label: t.ops.dismiss, positive: true },
              ])}
            </Item>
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

function Item({ meta, title, body, link, linkText = "→", full = false, children }: { meta: string; title?: string; body: string; link?: string; linkText?: string; full?: boolean; children: React.ReactNode }) {
  return (
    <div className="glass flex flex-col gap-1.5 rounded-[18px] px-4 py-3">
      <span className="text-[12px] text-soft">{meta}</span>
      {title && <span className="font-semibold">{title}</span>}
      <p className={`whitespace-pre-wrap text-[13px] leading-6 ${full ? "" : "line-clamp-4"}`}>{body}</p>
      {link && (
        <Link href={link} className="flex min-h-9 items-center self-start text-[13px] text-tab">
          {linkText}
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
