"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NicknameForm } from "@/components/community/NicknameForm";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Chip, Notice, SectionTitle } from "@/components/ui";
import { caring } from "@/i18n/caring";
import { companion } from "@/i18n/companion";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { scratch, useApi, usePrivateVisit } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import { SESSION_LANGS, errorText, type CommunityMeta, type CommunityProfile, type CompanionMe, type CompanionPost, type SessionLang } from "@/lib/talk";
import { CHOICES, SCENES, TRAINING, type Choice, type Scene } from "@/lib/training";

/**
 * 暖心陪伴者：说明 → 五个情景的基础培训 → 申请 → 客服审核 → 领取等回应的帖子。
 * 只写“在做什么”，不显示回应了多少条，也没有排名。
 */
export default function CompanionPage() {
  const { t, href, locale } = useI18n();
  const c = companion[locale];
  const { user, ready } = useSession();
  const visit = usePrivateVisit();
  const me = useApi<CompanionMe | undefined>(user ? "/community/companion" : null, locale, String(user?.id));
  const meta = useApi<CommunityMeta>("/community/meta", locale);
  const status = me.data?.status;
  const loaded = !user || (!me.loading && !me.error);

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={c.title} backHref={href("/community?tab=waiting")} />
      <div className="flex flex-col gap-5 px-5 pb-[max(28px,env(safe-area-inset-bottom))]">
        {/* 功能关着：只留说明，申请过的人还可以退出并删掉资料 */}
        {!features.companions && <Notice>{t.errors.FEATURE_CLOSED}</Notice>}
        {!features.companions && status && status !== "STOPPED" && <Leave label={status === "PENDING" ? c.withdraw : c.leave} onDone={me.reload} />}
        {features.companions && <>
        {ready && loaded && status !== "ACTIVE" && (
          <section className="flex flex-col gap-3">
            <p className="text-[15px] leading-7 break-keep [overflow-wrap:anywhere]">{c.lead}</p>
            <ul className="glass flex flex-col gap-2 rounded-[20px] px-4 py-3.5 text-[14px] leading-6">
              {c.facts.map((f) => (
                <li key={f} className="flex gap-2">
                  <Icon name="check" size={15} className="mt-1 shrink-0 text-accent" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {ready && !user && (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/community/companion")} className="btn-primary self-center">
            {t.login.submit}
          </Link>
        )}
        {me.error && <Notice tone="danger">{errorText(t, me.error)}</Notice>}
        {user && !me.error && me.loading && !me.data && <p className="py-10 text-center text-muted">{t.common.loading}</p>}

        {status === "PENDING" && (
          <>
            <Notice tone="accent">{c.pending}</Notice>
            <Leave label={c.withdraw} onDone={me.reload} />
          </>
        )}
        {status === "STOPPED" && <Notice>{c.stopped}</Notice>}
        {status === "RETURNED" && me.data?.reason && <Notice tone="accent">{fmt(c.returned, { reason: c.returnReasons[me.data.reason] })}</Notice>}
        {user && loaded && meta.data && (!status || status === "RETURNED") && <Apply key={`${user.id}-${visit}`} meta={meta.data} old={me.data ?? null} onDone={me.reload} />}
        {status === "ACTIVE" && meta.data && <Desk me={me.data!} meta={meta.data} onChanged={me.reload} />}
        </>}
      </div>
    </main>
  );
}

/** 先过五个情景，再填语言、话题和自我介绍。没有社区昵称的先设一个 */
function Apply({ meta, old, onDone }: { meta: CommunityMeta; old: CompanionMe | null; onDone: () => void }) {
  const { t, locale } = useI18n();
  const c = companion[locale];
  const profile = useApi<CommunityProfile | undefined>("/community/profile", locale);
  const [answers, setAnswers] = useState<Partial<Record<Scene, Choice>>>({});
  const [langs, setLangs] = useState<SessionLang[]>(old?.langs ?? [locale as SessionLang]);
  const [topics, setTopics] = useState<string[]>(old?.topics ?? []);
  const [intro, setIntro] = useState(old?.intro ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const trained = SCENES.every((s) => answers[s] === TRAINING[s]);
  const ready = trained && langs.length > 0 && topics.length > 0 && intro.trim().length >= 10;

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/community/companion", { method: "POST", body: { answers, langs, topics, intro: intro.trim() } });
      onDone();
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  if (profile.loading && !profile.data) return null;
  if (!profile.data) return <NicknameForm current={null} onSaved={profile.reload} />;
  return (
    <>
      <section className="flex flex-col gap-3">
        <SectionTitle>{c.training}</SectionTitle>
        <p className="text-[13px] leading-5 text-muted">{c.trainingHint}</p>
        {SCENES.map((s, i) => {
          const picked = answers[s];
          const right = picked === TRAINING[s];
          return (
            <fieldset key={s} className="glass flex min-w-0 flex-col gap-2 rounded-[20px] px-4 py-3.5">
              <legend className="sr-only">{c.scenes[s].ask}</legend>
              <p className="text-[15px] font-semibold leading-7">
                {i + 1}. {c.scenes[s].ask}
              </p>
              {CHOICES.map((k) => (
                <label key={k} className={`flex min-h-11 items-start gap-2.5 rounded-[14px] px-3 py-2.5 text-[14px] leading-6 ${picked === k ? "bg-[var(--chip-on)] ring-1 ring-[var(--glass-border)]" : ""}`}>
                  <input type="radio" name={s} checked={picked === k} onChange={() => setAnswers((a) => ({ ...a, [s]: k }))} className="mt-1.5 shrink-0 accent-[var(--tab-active)]" />
                  {c.scenes[s].options[k]}
                </label>
              ))}
              {picked && (
                <p role="status" className={`px-1 text-[13px] leading-6 ${right ? "text-tab" : "text-accent"}`}>
                  {right ? `${c.right} ${c.scenes[s].why}` : c.again}
                </p>
              )}
            </fieldset>
          );
        })}
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle>{c.apply}</SectionTitle>
        <Picks meta={meta} langs={langs} topics={topics} onLangs={setLangs} onTopics={setTopics} />
        <label className="flex flex-col gap-1.5 text-[14px] text-muted">
          {c.intro}
          <textarea value={intro} rows={4} maxLength={500} onChange={(e) => setIntro(e.target.value)} placeholder={c.introPh} className="field resize-y text-ink" />
          <span className="text-[12px] leading-5 text-soft">{c.introHint}</span>
        </label>
        {err && <Notice tone="danger">{err}</Notice>}
        {!trained && <p className="text-[13px] leading-5 text-muted">{c.finish}</p>}
        <button type="button" disabled={!ready || busy} onClick={submit} className="btn-primary w-full">
          {c.submit}
        </button>
      </section>
    </>
  );
}

function Picks({ meta, langs, topics, onLangs, onTopics }: { meta: CommunityMeta; langs: SessionLang[]; topics: string[]; onLangs: (v: SessionLang[]) => void; onTopics: (v: string[]) => void }) {
  const { t, locale } = useI18n();
  const c = companion[locale];
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] text-muted">{c.langs}</span>
        <div className="flex flex-wrap gap-1">
          {SESSION_LANGS.map((l) => (
            <Chip key={l} active={langs.includes(l)} onClick={() => onLangs(flip(langs, l))}>
              {t.langs[l]}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] text-muted">{c.topics}</span>
        {meta.boards.map((b) => (
          <div key={b.code} className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[12px] text-soft">{t.directions[b.code]}</span>
            {b.tags.map((g) => (
              <Chip key={g} active={topics.includes(g)} onClick={() => onTopics(flip(topics, g))}>
                # {(t.tags as Record<string, string>)[g] ?? g}
              </Chip>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

/** 陪伴者的工作台：有没有空、已经领取的、可以领取的、语言和话题 */
function Desk({ me, meta, onChanged }: { me: CompanionMe; meta: CommunityMeta; onChanged: () => void }) {
  const { t, href, locale } = useI18n();
  const c = companion[locale];
  const router = useRouter();
  const desk = useApi<{ mine: CompanionPost[]; open: CompanionPost[] }>("/community/companion/posts", locale);
  const [langs, setLangs] = useState(me.langs);
  const [topics, setTopics] = useState(me.topics);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await work();
      return true;
    } catch (e) {
      setErr(errorText(t, e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const prefs = (available: boolean) => run(() => api("/community/companion", { method: "PUT", body: { available, langs, topics } })).then((ok) => ok && (onChanged(), desk.reload(), true));
  const claim = async (p: CompanionPost) => {
    if (await run(() => api(`/community/companion/posts/${p.id}`, { method: "PUT" }))) router.push(href(`/community/p/${p.id}`));
    else desk.reload();
  };
  const release = (p: CompanionPost) => run(() => api(`/community/companion/posts/${p.id}`, { method: "DELETE" })).then(desk.reload);
  const until = (iso: string) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <>
      <label className="glass-strong flex items-start gap-3 rounded-[20px] px-4 py-3.5">
        <input type="checkbox" role="switch" checked={me.available} disabled={busy} onChange={(e) => void prefs(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--tab-active)]" />
        <span className="flex flex-col gap-0.5">
          <span className="text-[16px] font-semibold">{c.available}</span>
          <span className="text-[13px] leading-5 text-muted">{c.availableHint}</span>
        </span>
      </label>
      {(err || desk.error) && <Notice tone="danger">{err ?? errorText(t, desk.error)}</Notice>}

      {desk.data && desk.data.mine.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle>{c.mine}</SectionTitle>
          {desk.data.mine.map((p) => (
            <PostItem key={p.id} post={p} note={p.until && fmt(c.until, { time: until(p.until) })}>
              <Link href={href(`/community/p/${p.id}`)} className="btn-primary !min-h-11 !px-5 !text-[14px]">
                {c.write}
              </Link>
              <button type="button" disabled={busy} onClick={() => release(p)} className="btn-ghost glass !min-h-11 !px-4 !text-[14px]">
                {c.release}
              </button>
            </PostItem>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <SectionTitle>{c.open}</SectionTitle>
        <p className="text-[13px] leading-5 text-muted">{c.openHint}</p>
        {desk.data?.open.length === 0 && <Notice>{c.empty}</Notice>}
        {desk.data?.open.map((p) => (
          <PostItem key={p.id} post={p}>
            <button type="button" disabled={busy} onClick={() => claim(p)} className="btn-primary !min-h-11 !px-5 !text-[14px]">
              {c.claim}
            </button>
          </PostItem>
        ))}
      </section>

      <details className="glass rounded-[20px] px-4 py-1">
        <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-semibold">{c.prefs}</summary>
        <div className="flex flex-col gap-4 pb-4 pt-1">
          <Picks
            meta={meta}
            langs={langs}
            topics={topics}
            onLangs={(v) => {
              setLangs(v);
              setSaved(false);
            }}
            onTopics={(v) => {
              setTopics(v);
              setSaved(false);
            }}
          />
          <button type="button" disabled={busy || langs.length === 0 || topics.length === 0} onClick={() => prefs(me.available).then((ok) => setSaved(ok === true))} className="btn-ghost glass-strong self-start !min-h-11 !px-5 !text-[14px]">
            {saved ? c.saved : c.save}
          </button>
        </div>
      </details>
      <Leave label={c.leave} onDone={onChanged} />
    </>
  );
}

function PostItem({ post: p, note, children }: { post: CompanionPost; note?: string | null; children: React.ReactNode }) {
  const { t, href, locale } = useI18n();
  const c = companion[locale];
  return (
    <article className="glass flex flex-col gap-2 rounded-[20px] px-4 py-3.5">
      <Link href={href(`/community/p/${p.id}`)} className="flex flex-col gap-1">
        {p.title && <h3 className="text-[15px] font-semibold leading-6">{p.title}</h3>}
        <p className="line-clamp-3 text-[14px] leading-6 [overflow-wrap:anywhere]">{p.excerpt}</p>
      </Link>
      <p className="flex flex-wrap gap-x-1.5 text-[12px] leading-5 text-soft">
        <span>{[p.want ? t.community.wants[p.want] : t.community.kinds[p.kind], t.langs[p.lang], p.care === "MORE" ? caring[locale].care.status.MORE : fmt(c.hours, { n: p.hours })].join(" · ")}</span>
        {p.match && <span className="text-tab">· {c.match}</span>}
      </p>
      {note && <p className="text-[12px] text-accent">{note}</p>}
      <div className="flex flex-wrap gap-2">{children}</div>
    </article>
  );
}

function Leave({ label, onDone }: { label: string; onDone: () => void }) {
  const { t, locale } = useI18n();
  const [err, setErr] = useState<string | null>(null);
  const leave = async () => {
    if (!window.confirm(companion[locale].leaveConfirm)) return;
    try {
      await api("/community/companion", { method: "DELETE" });
      onDone();
    } catch (e) {
      setErr(errorText(t, e));
    }
  };
  return (
    <>
      {err && <Notice tone="danger">{err}</Notice>}
      <button type="button" onClick={leave} className="min-h-11 self-center px-4 text-[14px] text-danger">
        {label}
      </button>
    </>
  );
}
