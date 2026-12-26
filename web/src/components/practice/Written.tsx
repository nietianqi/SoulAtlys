"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { usePrivateVisit } from "@/lib/hooks";
import { MAX_WORRIES, worryText, written, type PracticeText, type Worry } from "@/lib/practice";
import { useSession } from "@/lib/session";
import { Keep, type Labels } from "./parts";

const box = "glass-strong flex flex-col gap-4 rounded-[28px] p-5";
const ko = "[&:lang(ko)]:break-keep";

/** 写下的内容只在这一页。离开、换账号都清空，隐藏的路由也不留 */
function useFresh() {
  const { user } = useSession();
  return `${user?.id ?? "guest"}-${usePrivateVisit()}`;
}

type ThoughtProps = { c: Labels; name: string; copy: PracticeText["thought"] };
export function Thought(props: ThoughtProps) {
  const { ready } = useSession();
  return <fieldset disabled={!ready} className="min-w-0"><ThoughtForm key={useFresh()} {...props} /></fieldset>;
}
function ThoughtForm({ c, name, copy }: ThoughtProps) {
  const [values, setValues] = useState<string[]>(() => copy.fields.map(() => ""));
  const pairs = copy.fields.map(([label], i) => [label, values[i]] as const);
  return (
    <section className={box}>
      <div className="divide-y divide-[var(--glass-border)] rounded-2xl bg-[var(--chip-on)] px-4">
        {copy.examples.map(example => (
          <details key={example.title}>
            <summary className="cursor-pointer py-3 text-sm font-medium leading-6 text-tab">{example.title}</summary>
            <dl className="grid gap-3 pb-4 text-sm leading-6">
              {example.answers.map((answer, i) => (
                <div key={i}>
                  <dt className="font-medium text-muted">{i+1}. {copy.fields[i][0]}</dt>
                  <dd>{answer}</dd>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </div>
      {copy.fields.map(([label, hint], i) => (
        <label key={label} className="flex flex-col gap-1.5">
          <span className={`text-[16px] font-semibold ${ko}`}><span className="mr-1.5 text-accent tabular-nums">{i + 1}</span>{label}</span>
          <textarea rows={2} maxLength={250} autoComplete="off" value={values[i]} placeholder={hint} className="field resize-none text-[16px]"
            onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))} />
        </label>
      ))}
      <Keep c={c} name={name} text={written(pairs)} entry={{ fact: values[0].trim(), feeling: written(pairs.slice(1)) }} clear={() => setValues(copy.fields.map(() => ""))} />
    </section>
  );
}

type WorryProps = { c: Labels; name: string; copy: PracticeText["worry"] };
export function Worries(props: WorryProps) {
  const { ready } = useSession();
  return <fieldset disabled={!ready} className="min-w-0"><WorryForm key={useFresh()} {...props} /></fieldset>;
}
function WorryForm({ c, name, copy }: WorryProps) {
  const [draft, setDraft] = useState("");
  const [list, setList] = useState<Worry[]>([]);
  const change = (id: number, next: Partial<Worry>) => setList(list.map((w) => (w.id === id ? { ...w, ...next } : w)));
  const full = list.length >= MAX_WORRIES;
  const text = worryText(list, copy);
  return (
    <section className={box}>
      <form className="flex flex-col gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!draft.trim() || full) return;
        setList([...list, { id: (list.at(-1)?.id ?? 0) + 1, text: draft.trim(), can: null, step: "" }]);
        setDraft("");
      }}>
        <label htmlFor="worry" className={`text-[16px] font-semibold ${ko}`}>{copy.ask}</label>
        <div className="flex gap-2">
          <input id="worry" autoComplete="off" maxLength={80} value={draft} onChange={(e) => setDraft(e.target.value)} disabled={full} className="field min-w-0 flex-1 text-[16px]" />
          <button disabled={!draft.trim() || full} className="btn-primary !w-auto shrink-0 !px-5">{copy.add}</button>
        </div>
        {full && <p className="text-[13px] text-muted">{copy.full}</p>}
      </form>
      {list.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {list.map((w) => (
            <li key={w.id} className="glass flex flex-col gap-2 rounded-[20px] py-2 pl-4 pr-2">
              <div className="flex items-start gap-2">
                <span className="min-w-0 flex-1 pt-2.5 text-[16px] leading-6 wrap-anywhere">{w.text}</span>
                <button type="button" aria-label={`${copy.remove}: ${w.text}`} onClick={() => setList(list.filter((x) => x.id !== w.id))} className="flex size-11 shrink-0 items-center justify-center text-soft"><Icon name="close" size={16} /></button>
              </div>
              <div className="flex flex-wrap gap-2 pr-2">
                {([[true, copy.can], [false, copy.cannot]] as const).map(([can, label]) => (
                  <button key={label} type="button" aria-pressed={w.can === can} onClick={() => change(w.id, { can })} className={`glass min-h-11 flex-1 rounded-full px-3 text-[14px] aria-pressed:bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:text-tab ${ko}`}>{label}</button>
                ))}
              </div>
              {w.can && <input aria-label={copy.step} placeholder={copy.step} autoComplete="off" maxLength={100} value={w.step} onChange={(e) => change(w.id, { step: e.target.value })} className="field mb-1 mr-2 !w-auto text-[16px]" />}
              {w.can === false && <p className="pb-2 pr-2 text-[14px] leading-6 text-muted">{copy.later}</p>}
            </li>
          ))}
        </ul>
      )}
      <Keep c={c} name={name} text={text} entry={{ fact: text }} clear={() => { setList([]); setDraft(""); }} />
    </section>
  );
}
