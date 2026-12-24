"use client";

import { Notice, SectionTitle } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { study } from "@/i18n/study";
import { useApi } from "@/lib/hooks";
import type { StudySummary } from "@/lib/review";
import { errorText } from "@/lib/talk";

/** 在日适应报告的汇总：每套测评每种语言有多少人同意，人数够了再看平均值 */
export function StudyDesk() {
  const { t, locale } = useI18n();
  const c = study[locale].ops;
  const desk = useApi<StudySummary>("/ops/quizzes/study", locale);
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{c.title}</SectionTitle>
      {desk.error && <Notice tone="danger">{errorText(t, desk.error)}</Notice>}
      {desk.data && <Notice>{fmt(c.hint, { n: desk.data.minPeople })}</Notice>}
      {desk.data?.items.map((item) => (
        <details key={item.slug} className="glass rounded-[18px]">
          <summary className="flex cursor-pointer items-baseline justify-between gap-3 px-4 py-3">
            <b>{item.title}</b>
            <span className="shrink-0 text-[12px] text-muted">{item.version} · {fmt(c.people, { n: item.groups.reduce((n, g) => n + g.people, 0) })}</span>
          </summary>
          <div className="flex flex-col gap-3 px-4 pb-4 text-[14px] leading-6">
            {item.groups.map((g) => (
              <div key={g.lang}>
                <p className="font-semibold">{t.langs[g.lang]} · {fmt(c.people, { n: g.people })}</p>
                {g.averages.length ? (
                  <ul className="text-muted">{g.averages.map((a) => <li key={a.label}>{a.label} · {a.average}{item.kind === "SCALE" ? " / 5" : "%"}</li>)}</ul>
                ) : <p className="text-[13px] text-muted">{c.few}</p>}
              </div>
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}
