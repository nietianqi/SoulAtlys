"use client";

import Link from "next/link";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Arrow, Icon } from "@/components/icons";
import { fmt, useI18n } from "@/i18n/provider";
import { traitCopy, type TraitGroup } from "@/i18n/traits";
import { api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";

type Trait = {
  id: string; text: string; original: string | null;
  evidence: { slug: string; title: string; attemptId: number; createdAt: string; label: string; count: number; total: number; score: number | null; position: string | null; observation: string };
};
type Traits = { groups: { group: TraitGroup; traits: Trait[] }[]; hidden: Trait[]; goal: string | null };
type Save = (path: "traits" | "goal", body: unknown) => Promise<boolean>;

/** 画像里的特点和近期想改善的一件事 */
export function TraitsSection() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const c = traitCopy[locale];
  const { data, setData } = useApi<Traits>(user ? "/portrait/traits" : null, locale, String(user?.id));
  const [error, fail] = useState<string | null>(null);
  const [crisis, help] = useState(false);
  if (!data) return null;
  const save: Save = async (path, body) => {
    fail(null);
    try {
      const r = await api<{ traits: Traits; crisis: boolean }>(`/portrait/${path}`, { method: "PUT", body, locale });
      setData(r.traits);
      help(r.crisis);
      return true;
    } catch (e) {
      fail(errorText(t, e));
      return false;
    }
  };
  return <>
    {crisis && <section className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <p role="alert" className="text-[15px] leading-7">{c.crisis}</p>
      <HelpResources />
    </section>}
    {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
    {(data.groups.length > 0 || data.hidden.length > 0) && <section aria-labelledby="traits" className="flex flex-col gap-3">
      <div className="px-1">
        <h2 id="traits" className="serif text-[20px] font-bold">{c.title}</h2>
        <p className="mt-1 text-[13px] leading-6 text-muted">{c.lead}</p>
      </div>
      {data.groups.map((g) => (
        <div key={g.group} className="glass-strong rounded-[24px] px-5 pt-3 pb-1">
          <h3 className="text-[13px] font-semibold text-tab">{c.groups[g.group]}</h3>
          <ul className="divide-y divide-line">{g.traits.map((x) => <Row key={x.id} trait={x} save={save} />)}</ul>
        </div>
      ))}
      {data.hidden.length > 0 && <details className="group glass rounded-[22px] px-5">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[14px] text-muted [&::-webkit-details-marker]:hidden">{fmt(c.hidden, { n: data.hidden.length })}<Icon name="chevronRight" size={16} className="transition-transform group-open:rotate-90" /></summary>
        <ul className="divide-y divide-line pb-2">{data.hidden.map((x) => (
          <li key={x.id} className="flex min-h-12 items-center justify-between gap-3 text-[14px]">{x.text}
            <button type="button" onClick={() => save("traits", { id: x.id, hidden: false, words: x.original ? x.text : null })} className="min-h-11 shrink-0 px-2 text-tab">{c.show}</button>
          </li>
        ))}</ul>
      </details>}
    </section>}
    <Goal key={data.goal ?? ""} goal={data.goal} save={save} />
  </>;
}

function Row({ trait: x, save }: { trait: Trait; save: Save }) {
  const { href, locale } = useI18n();
  const c = traitCopy[locale];
  const e = x.evidence;
  const [edit, open] = useState(false);
  const [words, write] = useState(x.original ? x.text : "");
  return (
    <li>
      <details className="group">
        <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-2 text-[16px] font-semibold leading-6 [&::-webkit-details-marker]:hidden">{x.text}<Icon name="chevronRight" size={16} className="shrink-0 text-soft transition-transform group-open:rotate-90" /></summary>
        <div className="flex flex-col gap-2 pb-3 text-[14px] leading-7">
          <p className="text-[12px] text-soft">{fmt(c.from, { title: e.title, date: formatDate(e.createdAt, locale) })}</p>
          <p>{e.score === null ? fmt(c.chosen, { total: e.total, n: e.count, label: e.label }) : fmt(c.score, { label: e.label, score: e.score, position: e.position ?? "" })}</p>
          <p className="text-muted">{e.observation}</p>
          {x.original && <p className="text-[13px] text-soft">{fmt(c.origin, { text: x.original })}</p>}
          {edit ? <form className="flex flex-col gap-2" onSubmit={async (ev) => {
            ev.preventDefault();
            if (await save("traits", { id: x.id, hidden: false, words })) open(false);
          }}>
            <label className="flex flex-col gap-1.5"><span className="font-semibold">{c.words}</span>
              <input value={words} onChange={(ev) => write(ev.target.value)} maxLength={30} className="field min-h-12 rounded-[16px] text-[16px]" />
              <span className="text-[12px] leading-5 text-soft">{c.wordsHint}</span>
            </label>
            <button type="submit" disabled={!words.trim()} className="btn-primary !min-h-12 !text-[15px]">{c.save}</button>
          </form> : <div className="flex flex-wrap gap-x-5 text-[13px]">
            <Link href={href(`/quiz/${e.slug}/result`)} onClick={() => scratch.set(`quizResult.${e.slug}`, { saved: true, attemptId: e.attemptId })} className="min-h-11 content-center font-semibold text-tab">{c.full}<Arrow /></Link>
            <button type="button" onClick={() => open(true)} className="min-h-11 text-tab">{c.mine}</button>
            {x.original && <button type="button" onClick={() => save("traits", { id: x.id, hidden: false, words: null })} className="min-h-11 text-muted">{c.reset}</button>}
            <button type="button" onClick={() => save("traits", { id: x.id, hidden: true, words: x.original ? x.text : null })} className="min-h-11 text-muted">{c.hide}</button>
          </div>}
        </div>
      </details>
    </li>
  );
}

function Goal({ goal, save }: { goal: string | null; save: Save }) {
  const { locale } = useI18n();
  const c = traitCopy[locale];
  const [edit, open] = useState(false);
  const [text, write] = useState(goal ?? "");
  return (
    <section aria-labelledby="goal" className="glass flex flex-col gap-2 rounded-[24px] px-5 py-4">
      <h2 id="goal" className="text-[16px] font-semibold">{c.goal}</h2>
      {goal && !edit && <p className="text-[16px] leading-7 [overflow-wrap:anywhere]">{goal}</p>}
      {edit ? <form className="flex flex-col gap-2" onSubmit={async (e) => {
        e.preventDefault();
        if (await save("goal", { text })) open(false);
      }}>
        <textarea aria-labelledby="goal" value={text} onChange={(e) => write(e.target.value)} maxLength={100} rows={2} placeholder={c.goalPlace} className="field resize-none rounded-[18px] text-[16px] leading-7" />
        <button type="submit" className="btn-primary !min-h-12 !text-[15px]">{c.save}</button>
      </form> : <button type="button" onClick={() => open(true)} className="btn-ghost glass-strong !text-[14px]"><Icon name="pen" size={16} />{goal ? c.goalEdit : c.goalAdd}</button>}
      <p className="text-[12px] leading-5 text-soft">{c.goalHint}</p>
    </section>
  );
}
