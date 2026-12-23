"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Halo } from "@/components/divination/fx/Halo";
import { Sparks } from "@/components/divination/fx/Sparks";
import { ResultExits } from "@/components/divination/ResultExits";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";
import type { MatchSide, MatchView, Relation, ZodiacSign } from "@/lib/types";

const relations: Relation[] = ["LOVE", "FRIEND", "WORK", "FAMILY"];
type Slot = "me" | "other";

/**
 * 星座配对（PRD F04 第二批·缘分类）：选自己和对方的星座，看两个元素组合的相处节奏。
 * 不要对方的生日或任何个人信息，不打分，不限次，不保存。关系只影响推荐哪套测评。
 */
export default function MatchPage() {
  const { t, href, locale } = useI18n();
  const signs = useApi<ZodiacSign[]>("/zodiac", locale);
  const [picked, setPicked] = useState<Record<Slot, string | null>>({ me: null, other: null });
  const [slot, setSlot] = useState<Slot>("me");
  const [relation, setRelation] = useState<Relation>("LOVE");
  const [query, setQuery] = useState<string | null>(null);
  const result = useApi<MatchView>(query, locale);

  const byCode = (code: string | null) => (signs.data ?? []).find((s) => s.code === code) ?? null;

  const choose = (code: string) => {
    const next = { ...picked, [slot]: code };
    setPicked(next);
    // 选完一边自动切到还空着的另一边
    if (slot === "me" && !next.other) setSlot("other");
    if (slot === "other" && !next.me) setSlot("me");
  };

  const see = () => {
    if (!picked.me || !picked.other) return;
    setQuery(`/match?me=${picked.me}&other=${picked.other}&relation=${relation}`);
    window.scrollTo({ top: 0 });
  };

  const back = () => {
    setQuery(null);
    window.scrollTo({ top: 0 });
  };

  const slotCard = (key: Slot, label: string) => {
    const sign = byCode(picked[key]);
    const active = slot === key;
    return (
      <button
        type="button"
        onClick={() => setSlot(key)}
        aria-pressed={active}
        className={`glass flex min-h-[104px] flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-2 py-3 transition ${active ? "ring-2 ring-[var(--accent)]" : ""}`}
      >
        <span className="text-[12px] text-muted">{label}</span>
        {sign ? (
          <>
            <span aria-hidden="true" className="serif text-[30px] leading-9 text-accent [font-variant-emoji:text]">
              {sign.glyph}
              {"\uFE0E"}
            </span>
            <span className="text-[15px] font-semibold">{sign.name}</span>
          </>
        ) : (
          <span className="flex size-10 items-center justify-center rounded-full border border-dashed border-[var(--glass-border)] text-soft">
            <Icon name="plus" size={18} />
          </span>
        )}
      </button>
    );
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_60%_at_50%_20%,rgba(230,120,160,0.22),transparent_70%)] night:bg-[radial-gradient(60%_50%_at_50%_20%,rgba(220,182,117,0.14),transparent_70%)]" />
      <TopBar title={t.match.title} backHref={href("/explore#tarot")} onBack={query ? back : undefined} />

      {!query && (
        <div className="relative flex flex-col gap-5 px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
          <p className="px-1 text-[14px] leading-6 text-muted">{t.match.lead}</p>

          <div className="flex items-center gap-2">
            {slotCard("me", t.match.me)}
            <span aria-hidden="true" className="serif text-[22px] text-soft">
              ×
            </span>
            {slotCard("other", t.match.other)}
          </div>

          {signs.loading && <p className="px-1 text-sm text-muted">{t.common.loading}</p>}
          {signs.error && (
            <button type="button" onClick={signs.reload} className="glass min-h-12 rounded-2xl text-sm">
              {t.common.error} {t.common.retry}
            </button>
          )}
          <ul className="grid grid-cols-4 gap-2" aria-label={slot === "me" ? t.match.me : t.match.other}>
            {(signs.data ?? []).map((s) => {
              const on = picked[slot] === s.code;
              return (
                <li key={s.code}>
                  <button
                    type="button"
                    onClick={() => choose(s.code)}
                    aria-pressed={on}
                    className={`flex w-full flex-col items-center gap-0.5 rounded-[16px] px-1 pb-2 pt-1.5 transition ${on ? "glass-strong ring-1 ring-[var(--accent)]" : "glass"}`}
                  >
                    <span aria-hidden="true" className="serif text-[22px] leading-7 text-accent [font-variant-emoji:text]">
                      {s.glyph}
                      {"\uFE0E"}
                    </span>
                    <span className="w-full truncate text-center text-[12px]">{s.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <section aria-labelledby="relation" className="flex flex-col gap-2">
            <h2 id="relation" className="px-1 text-[15px] font-semibold">
              {t.match.relation}
            </h2>
            <div className="flex flex-wrap gap-2">
              {relations.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRelation(r)}
                  aria-pressed={relation === r}
                  className={`min-h-10 rounded-full px-4 text-[14px] transition ${relation === r ? "glass-strong font-semibold text-tab" : "glass text-muted"}`}
                >
                  {t.match.relations[r]}
                </button>
              ))}
            </div>
          </section>

          <button type="button" onClick={see} disabled={!picked.me || !picked.other} className="btn-primary">
            {t.match.see}
          </button>
          {(!picked.me || !picked.other) && <p className="-mt-2 text-center text-[12px] text-soft">{t.match.pickBoth}</p>}

          <Link href={href("/zodiac")} className="px-1 text-center text-[13px] text-accent underline-offset-4 hover:underline">
            {t.match.unknown}
          </Link>
          <p className="px-1 text-center text-[12px] text-soft">{t.common.entertainment}</p>
        </div>
      )}

      {query && (
        <div className="relative flex flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          {result.loading && !result.data && <p className="mt-16 text-muted">{t.common.loading}</p>}
          {result.error && (
            <div className="mt-16 flex flex-col items-center gap-4">
              <p className="text-muted">{t.common.error}</p>
              <button type="button" onClick={back} className="btn-primary">
                {t.match.again}
              </button>
            </div>
          )}
          {result.data && (
            <>
              <span className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[12px] text-muted ring-1 ring-[var(--glass-border)]">
                {t.common.entertainment}
              </span>
              <div className="relative isolate mt-9 flex items-start justify-center gap-3">
                <Halo className="!top-[42px] !w-[180px]" />
                <Sparks delay={0.5} className="!top-[42px]" />
                <SideBadge side={result.data.me} from={-150} />
                <span aria-hidden="true" className="serif mt-8 text-[26px] text-soft">
                  ×
                </span>
                <SideBadge side={result.data.other} from={150} />
              </div>
              <h2 className="serif text-center text-[22px] font-bold leading-8">{result.data.pair.title}</h2>

              <Section title={t.match.rhythm} body={result.data.pair.rhythm} strong />
              <Section title={t.match.spark} body={result.data.pair.spark} />
              <Section title={t.match.friction} body={result.data.pair.friction} />
              <Section title={result.data.mode.title} body={result.data.mode.body} />
              <Section title={t.match.tip} body={result.data.pair.tip} icon />
              <Section title={t.match.together} body={result.data.pair.together} />
              <Section title={t.match.opener} body={result.data.pair.opener} />
              <Section title={fmt(t.match.communication, { sign: result.data.me.sign.name })} body={result.data.me.communication} />
              <Section title={fmt(t.match.communication, { sign: result.data.other.sign.name })} body={result.data.other.communication} />

              <p className="px-1 text-center text-[12px] leading-5 text-soft">{t.match.note}</p>

              <ResultExits
                recommendation={result.data.recommendation}
                journal={{
                  kind: "MATCH",
                  label: `${t.match.title} · ${result.data.me.sign.name} × ${result.data.other.sign.name}`,
                  prompt: result.data.pair.tip,
                }}
                secondary={{ label: t.match.again, icon: "pair", onClick: back }}
              />
            </>
          )}
        </div>
      )}
    </main>
  );
}

/** 两边的星座从两侧靠拢，碰到一起时迸出星屑 */
function SideBadge({ side, from }: { side: MatchSide; from: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div initial={reduce ? false : { x: from, opacity: 0 }} animate={{ x: [from, from * -0.1, 0], opacity: 1 }} transition={{ duration: reduce ? 0 : 0.85, ease: "easeInOut", x: { duration: reduce ? 0 : 0.85, times: [0, 0.62, 1], ease: "easeInOut" } }} className="flex w-[120px] flex-col items-center gap-1">
      <span
        aria-hidden="true"
        className="serif flex size-[84px] items-center justify-center rounded-full bg-[linear-gradient(160deg,var(--hero-from),var(--hero-to))] text-[40px] text-[#f3dfaa] shadow-[0_12px_30px_rgba(40,50,120,0.28)] ring-2 ring-[#d9b878]/60 [font-variant-emoji:text]"
      >
        {side.sign.glyph}
        {"\uFE0E"}
      </span>
      <span className="text-center text-[16px] font-semibold">{side.sign.name}</span>
      <span className="text-center text-[12px] leading-5 text-soft">
        {side.elementName}
        <br />
        {side.modeName}
      </span>
    </motion.div>
  );
}

function Section({ title, body, strong = false, icon = false }: { title: string; body: string; strong?: boolean; icon?: boolean }) {
  return (
    <section className={`${strong ? "glass-strong" : "glass"} w-full rounded-[24px] px-5 py-4`}>
      <h3 className="flex items-center gap-2 text-[13px] text-muted">
        {icon && <Icon name="sparkle" size={12} className="text-accent" />}
        {title}
      </h3>
      <p className={`mt-1.5 leading-7 ${strong ? "serif text-[17px] font-semibold" : "text-[15px]"}`}>{body}</p>
    </section>
  );
}
