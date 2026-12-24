"use client";

import { useReducedMotion } from "@/lib/reducedMotion";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Curtain, Ritual, SHUFFLE } from "@/components/divination/fx/Shuffle";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { KeepPrompt, useKeep } from "@/components/matter/Keep";
import { AskBack, FollowUp, MatterReading } from "@/components/matter/parts";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { api, ApiError } from "@/lib/api";
import { loadCard, markFresh, sleep, useFresh } from "@/lib/fresh";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { dayLabel, isDue, type Matter, type MatterSaved } from "@/lib/matter";
import { tokyoDate } from "@/lib/records";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import { errorText } from "@/lib/talk";

/** 一件事的牌和后续。通知、邮件和首页的回看都打开这里 */
export default function MatterPage() {
  const { id } = useParams<{ id: string }>();
  const { t, href, locale } = useI18n();
  const c = scenes[locale];
  const { user, ready } = useSession();
  const matter = useApi<Matter>(user ? `/matters/${id}` : null, locale, String(user?.id));

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <TopBar title={c.title} backHref={href("/tarot/calendar")} />
      <div className="flex flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user ? (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", `/ask/${id}`)} className="btn-primary mt-8">{t.login.submit}</Link>
        ) : matter.data ? (
          <Detail key={matter.data.id} matter={matter.data} onChange={matter.setData} onReload={matter.reload} />
        ) : matter.error?.status === 404 ? (
          <>
            <p className="mt-10 text-center text-[15px] leading-7 text-muted">{c.gone}</p>
            <Link href={href("/ask")} className="btn-primary">{c.title}</Link>
          </>
        ) : matter.error ? (
          <button type="button" onClick={matter.reload} className="btn-ghost glass mt-8">{t.common.retry}</button>
        ) : (
          <p role="status" className="mt-24 text-center text-muted">{t.common.loading}</p>
        )}
      </div>
    </main>
  );
}

function Detail({ matter: m, onChange, onReload }: { matter: Matter; onChange: (m: Matter) => void; onReload: () => void }) {
  const { t, href, locale } = useI18n();
  const c = scenes[locale];
  const router = useRouter();
  const reduce = useReducedMotion();
  const keep = useKeep();
  const now = m.draws[m.draws.length - 1];
  const fresh = useFresh(`matter-${m.id}-${now.no}`);
  const [asking, setAsking] = useState(fresh);
  const [telling, setTelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [casting, setCasting] = useState(false);
  const crisis = m.crisis;
  const [err, setErr] = useState<string | null>(null);
  const open = m.status === "OPEN";
  const due = isDue(m, tokyoDate());
  const last = now.answers[now.answers.length - 1];

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await work();
    } catch (e) {
      setErr(errorText(t, e));
      // 在别处改过或今天已经抽过：换成最新的内容
      if (e instanceof ApiError && e.status === 409) onReload();
    } finally {
      setBusy(false);
      setCasting(false);
    }
  }

  const book = (askIn: number | null, mail: boolean) => run(async () => {
    onChange(await api<Matter>(`/matters/${m.id}/ask`, { method: "PUT", body: { askIn, mail }, locale }));
    setAsking(false);
  });

  const again = () => run(async () => {
    setCasting(!reduce);
    const [next] = await Promise.all([api<Matter>(`/matters/${m.id}/draw`, { method: "POST", body: { rev: m.rev }, locale }), !reduce && sleep(SHUFFLE)]);
    const drawn = next.draws[next.draws.length - 1];
    if (!reduce) {
      await loadCard(drawn.reading.card.number);
      markFresh(`matter-${next.id}-${drawn.no}`);
    }
    setAsking(next.askOn == null);
    setTelling(false);
    onChange(next);
    window.scrollTo(0, 0);
  });

  const remove = () => {
    if (!window.confirm(c.removeConfirm)) return;
    void run(async () => {
      await api(`/matters/${m.id}`, { method: "DELETE" });
      router.replace(href("/tarot/calendar"));
    });
  };

  return (
    <>
      {casting && <Ritual label={c.drawing} />}
      {fresh && <Curtain />}
      <header className="w-full text-center">
        <p className="text-[13px] text-muted">{c.scenes[m.scene].name} · {dayLabel(now.date, locale)}{!open && ` · ${c.over}`}</p>
        <h2 className="serif mt-1 whitespace-pre-wrap text-[20px] font-semibold leading-8 [overflow-wrap:anywhere]">{m.question ?? c.untitled}</h2>
      </header>

      {crisis && (
        <section className="glass-strong flex w-full flex-col gap-3 rounded-[24px] px-5 py-4">
          <h2 className="serif text-[19px] font-bold">{t.journal.crisis}</h2>
          <p className="text-[15px] leading-7 text-muted">{t.journal.crisisBody}</p>
          <HelpResources />
        </section>
      )}

      {open && !crisis && (due || telling) && (
        <FollowUp key={`${now.no}-${now.answers.length}`} mail={m.askMail} busy={busy} onSubmit={(body) => run(async () => {
          const result = await api<MatterSaved>(`/matters/${m.id}/answers`, { method: "POST", body: { rev: m.rev, ...body }, locale });
          setTelling(false);
          setAsking(false);

          onChange(result.matter);
          window.scrollTo(0, 0);
        })} />
      )}

      {!crisis && last && !(due || telling) && (
        <section role="status" className="glass-strong flex w-full flex-col gap-2 rounded-[24px] px-5 py-4">
          <h2 className="text-[16px] font-semibold">{c.outcomes[last.outcome]}</h2>
          {last.note && <p className="whitespace-pre-wrap text-[15px] leading-7 [overflow-wrap:anywhere]">{last.note}</p>}
          <p className="text-[14px] leading-7 text-muted">{c.replies[last.outcome]}</p>
          {now.answers.slice(0, -1).reverse().map((a) => (
            <p key={a.at} className="whitespace-pre-wrap text-[13px] leading-6 text-soft [overflow-wrap:anywhere]">
              {formatDate(a.at, locale)} · {c.outcomes[a.outcome]}{a.note && ` · ${a.note}`}
            </p>
          ))}
          {last.outcome === "HARDER" && (
            <div className="flex flex-wrap gap-2.5">
              {features.services && <Link href={href("/talk")} className="btn-ghost glass grow !px-4 !text-[15px]"><Icon name="heart" size={17} />{t.home.listen}</Link>}
              <Link href={href("/help")} className="btn-ghost glass grow !px-4 !text-[15px] text-danger"><Icon name="lifebuoy" size={17} />{t.common.help}</Link>
            </div>
          )}
          {(m.canDraw || m.drewToday) && (
            <div className="mt-1 flex flex-col gap-2 border-t border-line pt-3">
              <p className="text-[13px] leading-6 text-muted">{m.canDraw ? c.redrawHint : c.tomorrow}</p>
              {m.canDraw && <button type="button" disabled={busy} onClick={again} className={`${last.outcome === "HARDER" ? "btn-ghost glass" : "btn-primary"} !text-[15px]`}><Icon name="cards" size={17} />{c.redraw}</button>}
            </div>
          )}
        </section>
      )}

      {err && <p role="alert" className="text-center text-sm text-danger">{err}</p>}

      {!crisis && <MatterReading key={now.no} draw={now} scene={m.scene} live={fresh} />}

      {open && !due && !telling && !crisis && (asking ? <AskBack busy={busy} initial={m.askMail} onPick={book} /> : (
        <section className="glass flex w-full flex-col gap-1 rounded-[24px] px-5 py-3">
          <p className="flex items-center gap-2 text-[14px] leading-6">
            <Icon name="calendar" size={17} className="shrink-0 text-accent" />
            {m.askOn ? fmt(m.askMail ? c.bookedMail : c.booked, { date: dayLabel(m.askOn, locale) }) : c.notBooked}
          </p>
          <div className="flex flex-wrap gap-x-5">
            <button type="button" onClick={() => setTelling(true)} className="min-h-11 text-[14px] font-semibold text-tab">{c.followNow}</button>
            <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-[14px] text-tab">{c.change}</button>
            {m.askOn && <button type="button" disabled={busy} onClick={() => book(null, false)} className="min-h-11 text-[14px] text-muted">{c.cancel}</button>}
          </div>
        </section>
      ))}

      {!crisis && keep.asked === false && <KeepPrompt onChoose={keep.set} />}

      {!crisis && m.draws.length > 1 && (
        <section className="flex w-full flex-col gap-2">
          <h2 className="px-1 text-[15px] font-semibold">{c.earlier}</h2>
          {m.draws.slice(0, -1).reverse().map((d) => (
            <article key={d.no} className="glass rounded-[20px] px-4 py-3">
              <p className="text-[12px] text-muted">{dayLabel(d.date, locale)}</p>
              <h3 className="text-[15px] font-semibold">{d.reading.card.name} · {d.reading.card.keyword}</h3>
              <p className="mt-1 text-[14px] leading-6 text-muted">{d.reading.reading}</p>
              {d.answers.map((a) => (
                <p key={a.at} className="mt-1 whitespace-pre-wrap text-[14px] leading-6 [overflow-wrap:anywhere]">{c.outcomes[a.outcome]}{a.note && ` · ${a.note}`}</p>
              ))}
            </article>
          ))}
        </section>
      )}

      <div className="flex w-full flex-wrap items-center justify-center gap-x-6">
        <Link
          href={href("/journal/new")}
          onClick={() => scratch.set("journalSource", { kind: "TAROT", label: `${c.title} · ${now.reading.card.name}`, prompt: c.scenes[m.scene].ask })}
          className="min-h-11 content-center text-[14px] text-tab"
        >
          {t.divination.writeDown}
        </Link>
        <button type="button" disabled={busy} onClick={remove} className="min-h-11 text-[14px] text-danger">{c.remove}</button>
      </div>
      <p className="text-center text-[12px] leading-5 text-soft">{t.common.entertainment} · {t.common.privateOnly}</p>
    </>
  );
}
