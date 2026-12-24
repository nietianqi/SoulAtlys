"use client";

import { useState } from "react";
import { Chip, Notice, SectionTitle } from "@/components/ui";
import { caring } from "@/i18n/caring";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, useApi } from "@/lib/hooks";
import { errorText, type SessionLang } from "@/lib/talk";

type Person = { userId: number; nickname: string; status: "PENDING" | "ACTIVE" | "STOPPED"; langs: SessionLang[]; topics: string[]; intro: string; available: boolean; appliedAt: string };
type Reason = "INTRO" | "TOPICS" | "CONDUCT";

/** 暖心陪伴者的申请、退回、停用和恢复 */
export function Companions() {
  const { t, locale } = useI18n();
  const c = caring[locale].ops;
  const list = useApi<Person[]>("/ops/companions", locale);
  const [asking, setAsking] = useState<{ userId: number; action: "RETURN" | "STOP" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const decide = async (userId: number, action: string, reason: Reason | null) => {
    setBusy(true);
    setErr(null);
    setAsking(null);
    try {
      await api(`/ops/companions/${userId}`, { method: "POST", body: { action, reason } });
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
      list.reload();
    }
  };
  const btn = "min-h-11 rounded-full px-4 text-[13px] ring-1 disabled:opacity-50";

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.companions}</SectionTitle>
      {(err || list.error) && <Notice tone="danger">{err ?? errorText(t, list.error)}</Notice>}
      {list.data?.length === 0 && <Notice>{t.ops.empty}</Notice>}
      {list.data?.map((p) => (
        <div key={p.userId} className="glass flex flex-col gap-1.5 rounded-[18px] px-4 py-3 text-[14px]">
          <span className="text-[12px] text-soft">
            {[{ PENDING: c.pending, ACTIVE: c.active, STOPPED: c.stopped }[p.status], p.available && c.free, formatDate(p.appliedAt, locale)].filter(Boolean).join(" · ")}
          </span>
          <span className="font-semibold">{p.nickname}</span>
          <span className="text-[13px] text-muted">
            {p.langs.map((l) => t.langs[l]).join(" · ")}
            <br />
            {p.topics.map((g) => `#${(t.tags as Record<string, string>)[g] ?? g}`).join(" ")}
          </span>
          <p className="whitespace-pre-wrap text-[13px] leading-6 [overflow-wrap:anywhere]">{p.intro}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {p.status !== "ACTIVE" && (
              <button type="button" disabled={busy} onClick={() => decide(p.userId, "APPROVE", null)} className={`${btn} text-tab ring-[var(--glass-border)]`}>
                {p.status === "PENDING" ? c.approve : c.restore}
              </button>
            )}
            {p.status !== "STOPPED" && (
              <button type="button" disabled={busy} onClick={() => setAsking({ userId: p.userId, action: p.status === "PENDING" ? "RETURN" : "STOP" })} className={`${btn} text-danger ring-current`}>
                {p.status === "PENDING" ? c.giveBack : c.stop}
              </button>
            )}
          </div>
          {asking?.userId === p.userId && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="w-full text-[12px] text-muted">{t.ops.pickReason}</span>
              {/* 停用只有一种原因 */}
              {(asking.action === "RETURN" ? (["INTRO", "TOPICS", "CONDUCT"] as const) : (["CONDUCT"] as const)).map((r) => (
                <Chip key={r} active onClick={() => decide(p.userId, asking.action, r)}>
                  {c.reasons[r]}
                </Chip>
              ))}
              <Chip active={false} onClick={() => setAsking(null)}>
                {t.common.cancel}
              </Chip>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

type Stats = {
  days: number;
  asked: number;
  matured: number;
  within24h: number;
  answered: number;
  medianMinutes: number | null;
  helped: number;
  posters: number;
  returned: number;
  danger: number;
  queued: number;
  openAlerts: number;
  waiting: Partial<Record<SessionLang, number>>;
  reactions: number;
  replies: number;
  helpful: number;
};

/** 社区指标：比例旁边写分子分母和目标，没有分母时写“还没有数据”，不显示 0% */
export function CommunityNumbers() {
  const { t, locale } = useI18n();
  const c = caring[locale].ops;
  const stats = useApi<Stats>("/ops/community/stats", locale);
  const s = stats.data;
  const waiting = Object.entries(s?.waiting ?? {}) as [SessionLang, number][];
  const time = (m: number) => (m < 60 ? fmt(c.minutes, { n: m }) : fmt(c.hours, { n: Math.round(m / 6) / 10 }));

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{fmt(c.stats, { n: s?.days ?? 28 })}</SectionTitle>
      {stats.error && <Notice tone="danger">{errorText(t, stats.error)}</Notice>}
      {s && (
        <>
          <p className="px-1 text-[13px] leading-5 text-muted">{c.statsHint}</p>
          {s.openAlerts > 0 && <Notice tone="danger">{fmt(c.open, { n: s.openAlerts })}</Notice>}
          <div className="grid grid-cols-2 gap-2.5">
            <Rate label={c.within} part={s.within24h} whole={s.matured} goal={85} />
            <Tile label={c.median} value={s.medianMinutes === null ? null : time(s.medianMinutes)} note={fmt(c.goal, { goal: `≤ ${fmt(c.hours, { n: 2 })}` })} missed={s.medianMinutes !== null && s.medianMinutes > 120} />
            <Rate label={c.helped} part={s.helped} whole={s.answered} goal={30} />
            <Rate label={c.returned} part={s.returned} whole={s.posters} goal={25} />
            <Rate label={c.danger} part={s.queued} whole={s.danger} goal={100} />
            <Tile label={c.waiting} value={String(waiting.reduce((n, [, v]) => n + v, 0))} note={waiting.map(([l, n]) => `${t.langs[l]} ${n}`).join(" · ")} />
          </div>
          <p className="px-1 text-[13px] text-muted">{fmt(c.counts, { reactions: s.reactions, replies: s.replies, helpful: s.helpful })}</p>
        </>
      )}
    </section>
  );
}

function Rate({ label, part, whole, goal }: { label: string; part: number; whole: number; goal: number }) {
  const { locale } = useI18n();
  const target = fmt(caring[locale].ops.goal, { goal: goal === 100 ? "100%" : `≥ ${goal}%` });
  // 向下取整：99.6% 不能显示成 100%
  const percent = whole === 0 ? null : Math.floor((part / whole) * 100);
  return <Tile label={label} value={percent === null ? null : `${percent}%`} note={whole === 0 ? target : `${part}/${whole} · ${target}`} missed={percent !== null && part * 100 < goal * whole} />;
}

function Tile({ label, value, note, missed = false }: { label: string; value: string | null; note: string; missed?: boolean }) {
  const { locale } = useI18n();
  return (
    <div className="glass flex min-w-0 flex-col gap-1 rounded-[18px] px-3.5 py-3">
      <span className="text-[12px] leading-4 text-muted break-keep [overflow-wrap:anywhere]">{label}</span>
      <span className={`mt-auto ${value === null ? "text-[14px] text-soft" : `text-[22px] font-semibold tabular-nums ${missed ? "text-danger" : "text-ink"}`}`}>{value ?? caring[locale].ops.none}</span>
      <span className="text-[12px] leading-4 text-soft">{note}</span>
    </div>
  );
}
