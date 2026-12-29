"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Keep, type Labels } from "@/components/practice/parts";
import { fmt, useI18n } from "@/i18n/provider";
import { FAMILIES, familyOf, isHeavy, MAX_PICKS, toggle, type Family, type FeelingsPage, type FeelingWords } from "@/lib/feelings";
import { usePrivateVisit } from "@/lib/hooks";
import { written } from "@/lib/practice";
import { useSession } from "@/lib/session";

type Props = {
  c: Labels;
  name: string;
  words: FeelingWords;
  tool: FeelingsPage["tool"];
  families: FeelingsPage["families"];
  /** 每一类接着可以看的页面，没有的不写 */
  links: Partial<Record<Family, { href: string; name: string }>>;
};
const ko = "[&:lang(ko)]:break-keep";

/** 选的词和写的话只在这一页。离开、换账号都清空 */
export function Picker(props: Props) {
  const { user } = useSession();
  return <Words key={`${user?.id ?? "guest"}-${usePrivateVisit()}`} {...props} />;
}

function Words({ c, name, words, tool, families, links }: Props) {
  const { t, href } = useI18n();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [why, setWhy] = useState("");
  const full = picked.length >= MAX_PICKS;
  const heavy = picked.some((w) => isHeavy(words, w));
  // 同一类选了几个词时，只说一次
  const kinds = [...new Set(picked.flatMap((w) => familyOf(words, w) ?? []))];
  const line = picked.join(t.journal.wordSep);
  const text = picked.length ? written([[tool.now, line], [tool.why, why]]) : "";

  return (
    <>
      <section aria-labelledby="feeling-ask" className="flex flex-col gap-2.5">
        <div className="px-1">
          <h2 id="feeling-ask" className={`serif text-[19px] font-semibold leading-snug ${ko}`}>{tool.ask}</h2>
          <p className={`mt-1 text-[14px] leading-6 text-muted ${ko}`}>{fmt(tool.hint, { n: MAX_PICKS })}</p>
        </div>
        {FAMILIES.map((family) => {
          const group = words[family];
          const count = group.words.filter(([w]) => picked.includes(w)).length;
          return (
            <details key={family} name="feelings" className="group glass rounded-[22px]">
              <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-3.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[17px] font-semibold leading-7">
                    {group.name}
                    {count > 0 && <span className="rounded-full bg-[var(--chip-on)] px-2 text-[13px] leading-6 text-tab tabular-nums">{count}</span>}
                  </span>
                  <span className={`block text-[14px] leading-6 text-muted group-open:hidden ${ko}`}>{group.words.map(([w]) => w).join(t.journal.wordSep)}</span>
                  <span className={`hidden text-[14px] leading-6 text-muted group-open:block ${ko}`}>{families[family].about}</span>
                </span>
                <Icon name="chevronRight" size={18} className="mt-1.5 shrink-0 text-soft transition-transform group-open:rotate-90" />
              </summary>
              <ul className="divide-y divide-[var(--glass-border)] border-t border-[var(--glass-border)] px-3">
                {group.words.map(([word, meaning]) => {
                  const on = picked.includes(word);
                  return (
                    <li key={word}>
                      <button type="button" aria-pressed={on} disabled={full && !on} onClick={() => setPicked((now) => toggle(now, word))}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left disabled:opacity-50 aria-pressed:bg-[var(--chip-on)] ${ko}`}>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-medium leading-6">{word}</span>
                          <span className="block text-[14px] leading-6 text-muted">{meaning}</span>
                        </span>
                        <span className="size-[18px] shrink-0 text-tab">{on && <Icon name="check" size={18} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {picked.length > 0 && (
                <div className="flex flex-col border-t border-[var(--glass-border)] p-3">
                  {full && <p className="px-2 pb-2 text-[13px] leading-5 text-muted">{tool.full}</p>}
                  <a href="#feeling-now" className="btn-primary">{tool.go}</a>
                </div>
              )}
            </details>
          );
        })}
      </section>

      <section id="feeling-now" aria-labelledby="feeling-now-title" className="glass-strong flex scroll-mt-20 flex-col gap-4 rounded-[28px] p-5">
        <div aria-live="polite">
          <h2 id="feeling-now-title" className="text-[14px] text-muted">{tool.now}</h2>
          {picked.length ? <p className={`serif mt-1 text-[24px] font-semibold leading-9 ${ko}`}>{line}</p> : <p className={`mt-1 text-[15px] leading-7 ${ko}`}>{tool.none}</p>}
        </div>
        {heavy ? (
          <div className="flex flex-col gap-3">
            <p className={`text-[16px] leading-8 ${ko}`}>{tool.heavy}</p>
            <Link href={href("/help")} className="btn-primary"><Icon name="lifebuoy" size={18} />{t.common.help}</Link>
          </div>
        ) : kinds.map((family) => {
          const link = links[family];
          return (
            <div key={family} className="flex flex-col gap-1">
              <p className={`text-[15px] leading-7 ${ko}`}>{families[family].next}</p>
              {link && <Link href={link.href} className="flex min-h-11 items-center gap-1 self-start text-[15px] text-tab">{link.name}<Icon name="chevronRight" size={16} /></Link>}
            </div>
          );
        })}
        {picked.length > 0 && (
          <>
            <label className="flex flex-col gap-1.5">
              <span className={`text-[16px] font-semibold ${ko}`}>{tool.why}</span>
              <textarea rows={2} maxLength={250} autoComplete="off" value={why} placeholder={tool.whyHint} onChange={(e) => setWhy(e.target.value)} className="field resize-none text-[16px]" />
            </label>
            <Keep c={c} name={name} text={text} entry={{ fact: why.trim(), feeling: line }} after={false} clear={() => { setPicked([]); setWhy(""); }} />
          </>
        )}
      </section>
    </>
  );
}
