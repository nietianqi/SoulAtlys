"use client";

import Link from "next/link";
import { Arrow, Icon, type IconName } from "@/components/icons";
import { TraitsSection } from "@/components/portrait/Traits";
import { TopBar } from "@/components/shell/TopBar";
import { planCopy } from "@/i18n/plan";
import { portrait } from "@/i18n/portrait";
import { fmt, useI18n } from "@/i18n/provider";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import type { Topic } from "@/lib/records";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import type { Portrait, PortraitQuiz } from "@/lib/types";

const icons: Record<Topic, IconName> = {
  LOVE: "heart", PEOPLE: "people", JAPAN_LIFE: "compass", SELF: "user", EMOTION: "cloud", FAMILY: "home", WORK: "briefcase",
};

/** 我的画像：每套测评最近一次的结果，按方向放好；没做过的说明能多看到什么 */
export default function PortraitPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const c = portrait[locale];
  const { data, error, loading, reload } = useApi<Portrait>(user ? "/portrait" : null, locale, String(user?.id));

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={c.title} />
      <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <div className="mt-10 flex flex-col items-center gap-4 text-center">
            <p className="leading-7 text-muted">{c.guest}</p>
            <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/portrait")} className="btn-primary">
              {t.login.submit}
            </Link>
            <Link href={href("/explore#assess")} className="min-h-11 content-center text-[14px] text-tab">
              {t.home.assess}<Arrow />
            </Link>
          </div>
        )}
        {error && <button type="button" onClick={reload} className="btn-ghost glass mt-10">{t.common.error} · {t.common.retry}</button>}
        {!data && loading && <p className="mt-16 text-center text-muted">{t.common.loading}</p>}
        {data && <Filled data={data} />}
      </div>
    </main>
  );
}

function Filled({ data }: { data: Portrait }) {
  const { t, href, locale } = useI18n();
  const c = portrait[locale];
  const done = data.areas.filter((a) => a.quizzes.some((q) => q.latest));
  // 做过的方向里没做过的也放在下面，上面只留结果
  const todo = data.areas.flatMap((a) => a.quizzes.filter((q) => !q.latest && q.slug !== data.next?.slug));
  return (
    <>
      <section className="glass-strong flex flex-col gap-3 rounded-[24px] px-5 py-4">
        <p className="serif text-[18px] font-semibold leading-7">{data.seen ? fmt(c.seen, { n: data.seen, total: data.total }) : c.empty}</p>
        <ul className="flex flex-wrap gap-2" aria-label={c.title}>
          {data.areas.map((a) => {
            const seen = done.includes(a);
            return (
              <li key={a.area} className={`flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] ${seen ? "bg-[var(--chip-on)] font-semibold text-tab" : "border border-dashed border-[var(--line)] text-muted"}`}>
                <Icon name={seen ? "check" : icons[a.area]} size={14} />
                {a.direction}
                {seen && <span className="sr-only">{c.done}</span>}
              </li>
            );
          })}
        </ul>
        <p className="text-[13px] leading-6 text-muted">{c.lead}</p>
      </section>

      {data.seen > 0 && <TraitsSection />}

      {data.next ? (
        <Link href={href(`/quiz/${data.next.slug}`)} className="glass flex items-center gap-3 rounded-[22px] px-4 py-3.5 ring-1 ring-[var(--tab-active)]">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[13px] font-semibold text-tab">{c.next}</span>
            <span className="text-[16px] font-semibold">{data.next.title} · {fmt(t.common.questions, { n: data.next.questionCount })}</span>
            <span className="text-[14px] leading-6 text-muted">{data.next.note}</span>
          </span>
          <Icon name="chevronRight" size={18} className="shrink-0" />
        </Link>
      ) : data.seen > 0 && <p className="glass rounded-[22px] px-4 py-3 text-[14px] leading-6 text-muted">{c.allDone}</p>}

      {features.membership && data.seen > 0 && (
        <Link href={href("/plan")} className="glass flex min-h-14 items-center gap-3 rounded-[22px] px-4 py-3">
          <Icon name="check" size={20} className="shrink-0 text-tab" />
          <span className="flex-1 text-[15px] font-semibold">{planCopy[locale].mine}</span>
          <Icon name="chevronRight" size={18} className="shrink-0" />
        </Link>
      )}

      {done.map((a) => (
        <section key={a.area} aria-labelledby={`area-${a.area}`} className="flex flex-col gap-3">
          <h2 id={`area-${a.area}`} className="flex items-center gap-2 px-1 text-[16px] font-semibold">
            <Icon name={icons[a.area]} size={18} className="text-tab" />
            {a.direction}
          </h2>
          {a.quizzes.map((q) => q.latest && <Piece key={q.slug} quiz={q} latest={q.latest} />)}
        </section>
      ))}

      {todo.length > 0 && (
        <section aria-labelledby="todo" className="flex flex-col gap-2">
          <h2 id="todo" className="px-1 text-[16px] font-semibold">{c.todo}
            <span className="ml-2 text-[13px] font-normal text-muted">{c.todoHint}</span>
          </h2>
          <ul className="glass divide-y divide-line rounded-[22px] px-4">
            {todo.map((q) => (
              <li key={q.slug}>
                <Link href={href(`/quiz/${q.slug}`)} className="flex min-h-14 items-center gap-3 py-3">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-medium">{q.title} <span className="text-[13px] font-normal text-muted">· {fmt(t.common.minutes, { n: q.minutes })}</span></span>
                    <span className="text-[13px] leading-5 text-muted">{q.adds}</span>
                  </span>
                  <Icon name="chevronRight" size={16} className="shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="flex gap-2 text-[12px] leading-5 text-soft">
        <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
        {t.common.privateOnly}
      </p>
    </>
  );
}

function Piece({ quiz: q, latest }: { quiz: PortraitQuiz; latest: NonNullable<PortraitQuiz["latest"]> }) {
  const { href, locale } = useI18n();
  const c = portrait[locale];
  return (
    <article className="glass-strong flex flex-col gap-2 rounded-[24px] px-5 pt-4 pb-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] text-muted">{q.title}</h3>
        <span className="shrink-0 text-[12px] text-soft">{formatDate(latest.createdAt, locale)}</span>
      </div>
      <p className={latest.outdated ? "text-[14px] leading-6 text-muted" : "serif text-[17px] font-semibold leading-7"}>{latest.outdated ? c.outdated : latest.observation}</p>
      {latest.traits.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {latest.traits.map((x) => (
            <li key={x.label} className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[13px] leading-5">
              {x.label} · <span className="text-tab">{x.position ?? fmt(c.count, { n: x.count })}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap justify-between gap-x-4 text-[13px]">
        {latest.outdated ? q.open && (
          <Link href={href(`/quiz/${q.slug}`)} className="min-h-11 content-center font-semibold text-tab">{q.title}<Arrow /></Link>
        ) : (
          <Link
            href={href(`/quiz/${q.slug}/result`)}
            onClick={() => scratch.set(`quizResult.${q.slug}`, { saved: true, attemptId: latest.attemptId })}
            className="min-h-11 content-center font-semibold text-tab"
          >
            {c.full}<Arrow />
          </Link>
        )}
        <Link href={href(`/quiz/${q.slug}/history`)} className="min-h-11 content-center text-muted">{fmt(c.times, { n: latest.times })}</Link>
      </div>
    </article>
  );
}
