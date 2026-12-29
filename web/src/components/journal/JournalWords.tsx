"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { FAMILIES, heavyWord, type Family, type FeelingWords } from "@/lib/feelings";

/** 点开才下载，只下载当前语言的词 */
const LOAD: Record<Locale, () => Promise<{ words: FeelingWords }>> = {
  "zh-Hans": () => import("@/content/feelings/words/zh-Hans"),
  ja: () => import("@/content/feelings/words/ja"),
  en: () => import("@/content/feelings/words/en"),
  ko: () => import("@/content/feelings/words/ko"),
};
const chip = "glass min-h-11 rounded-full px-3.5 text-[14px] [&:lang(ko)]:break-keep";

/** 写心事时想不出怎么形容感受，就从情绪词表里点一个。选了“绝望”时，下面马上给求助入口，不等保存 */
export function JournalWords({ feeling, onPick }: { feeling: string; onPick: (word: string) => void }) {
  const { t, locale, href } = useI18n();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState<FeelingWords>();
  const [failed, setFailed] = useState(false);
  const [family, setFamily] = useState<Family>(FAMILIES[0]);

  async function toggle() {
    setOpen(!open);
    if (open || words) return;
    setFailed(false);
    try {
      setWords((await LOAD[locale]()).words);
    } catch {
      setFailed(true); // 收起再点开会重试
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <button type="button" aria-expanded={open} aria-controls="feeling-words" onClick={toggle} className="flex min-h-11 items-center gap-1 self-start px-1 text-[14px] text-tab">
        {t.journal.findWord}
        <Icon name="chevronRight" size={16} className={`transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      <div id="feeling-words" hidden={!open} className="glass rounded-[22px] p-3.5">
        {failed && <p role="alert" className="text-[14px] text-danger">{t.common.error}</p>}
        {!words && !failed && <p className="text-[14px] text-muted">{t.common.loading}</p>}
        {words && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {FAMILIES.map((f) => (
                <button key={f} type="button" aria-pressed={family === f} onClick={() => setFamily(f)}
                  className={`${chip} text-muted aria-pressed:!bg-[var(--chip-on)] aria-pressed:font-semibold aria-pressed:text-tab aria-pressed:ring-2 aria-pressed:ring-[var(--tab-active)]`}>{words[f].name}</button>
              ))}
            </div>
            <p className="px-1 text-[13px] leading-5 text-soft">{t.journal.findWordHint}</p>
            <ul className="divide-y divide-[var(--glass-border)]">
              {words[family].words.map(([word, meaning]) => (
                <li key={word}>
                  <button type="button" onClick={() => onPick(word)} className="flex min-h-12 w-full flex-col justify-center px-1 py-2 text-left [&:lang(ko)]:break-keep">
                    <span className="text-[15px] font-medium leading-6">{word}</span>
                    <span className="text-[13px] leading-5 text-muted">{meaning}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {words && feeling.includes(heavyWord(words)) && (
        <div role="status" className="glass flex flex-col gap-2.5 rounded-[22px] p-4">
          <p className="text-[15px] leading-7 [&:lang(ko)]:break-keep">{t.journal.crisisBody}</p>
          <Link href={href("/help")} className="btn-primary"><Icon name="lifebuoy" size={18} />{t.common.help}</Link>
        </div>
      )}
    </div>
  );
}
