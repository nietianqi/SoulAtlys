"use client";

import type { Move, Phase, Retrograde } from "@/lib/sky";
import { litPercent, phaseIndex } from "@/lib/moon";
import { MoonShape } from "./MoonShape";
import { Fill, useNow, When } from "./When";

const DAY = 86_400_000;
type Words = Record<"moonIn" | "until" | "lit" | "shifts" | "to", string> & { phase: readonly string[] };

/** 现在的月亮：在哪个星座、什么时候换、是什么月相。数据是服务端算好的一段时间，这里按真实时间挑出当前的一项 */
export function MoonNow({ made, moves, angles, signs, texts, words }: { made: number; moves: Move[]; angles: number[]; signs: readonly string[]; texts: Record<number, string>; words: Words }) {
  const now = useNow(made, 11);
  const here = Math.max(0, moves.findLastIndex((m) => m.at <= now));
  const current = moves[here];
  const next = moves.slice(here + 1, here + 5);
  const day = (now - made) / DAY;
  const from = Math.max(0, Math.floor(day));
  const step = (angles[from + 1] - angles[from] + 360) % 360;
  const angle = (angles[from] + step * Math.max(0, day - from)) % 360;
  return (
    <>
      <section aria-labelledby="moon-now" className="glass-strong flex flex-col items-center gap-3 rounded-[26px] px-5 pb-5 pt-6 text-center">
        <MoonShape angle={angle} size={116} />
        <p className="text-[13px] text-muted">
          {words.phase[phaseIndex(angle)]} · {words.lit.replace("{n}", String(litPercent(angle)))}
        </p>
        <h2 id="moon-now" className="serif text-[24px] font-bold leading-snug">{words.moonIn.replace("{sign}", signs[current.sign])}</h2>
        {next[0] && (
          <p className="text-[15px]">
            <Fill text={words.until} with={{ time: <When at={next[0].at} />, sign: signs[next[0].sign] }} />
          </p>
        )}
        <p className="text-left text-[15px] leading-7 text-muted">{texts[current.sign]}</p>
      </section>
      <section aria-labelledby="moon-next" className="flex flex-col gap-2.5">
        <h2 id="moon-next" className="serif px-1 text-lg font-semibold">{words.shifts}</h2>
        <ul className="glass divide-y divide-[var(--glass-border)] rounded-[22px] px-5">
          {next.map((m) => (
            <li key={m.at} className="flex min-h-12 items-center justify-between gap-3 text-[15px]">
              <When at={m.at} />
              <span className="font-semibold">{words.to.replace("{sign}", signs[m.sign])}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** 下一次新月和满月 */
export function NextMoons({ made, moons, signs, words }: { made: number; moons: Phase[]; signs: readonly string[]; words: { new: string; full: string; inSign: string } }) {
  const now = useNow(made);
  const coming = [0, 2].flatMap((phase) => moons.find((m) => m.phase === phase && m.at > now) ?? []).sort((a, b) => a.at - b.at);
  return (
    <ul className="grid grid-cols-2 gap-2.5">
      {coming.map((m) => (
        <li key={m.phase} className="glass flex flex-col items-center gap-1.5 rounded-[22px] px-2 py-4 text-center">
          <MoonShape angle={m.phase * 90} size={44} />
          <span className="text-[13px] text-muted">{m.phase ? words.full : words.new}</span>
          <span className="text-[16px] font-semibold"><When at={m.at} /></span>
          <span className="text-[13px]">{words.inSign.replace("{sign}", signs[m.sign])}</span>
        </li>
      ))}
    </ul>
  );
}

/** 正在逆行的行星 */
export function BackNow({ made, planets, words }: { made: number; planets: { name: string; list: Retrograde[] }[]; words: { none: string; until: string } }) {
  const now = useNow(made);
  const back = planets.flatMap(({ name, list }) => list.filter((r) => r.start <= now && now < r.end).map((r) => ({ name, end: r.end })));
  if (!back.length) return <p className="text-[15px] leading-7">{words.none}</p>;
  return (
    <ul className="flex flex-col gap-1 text-[15px] leading-7">
      {back.map(({ name, end }) => <li key={name}><Fill text={words.until} with={{ star: <b>{name}</b>, time: <When at={end} as="date" /> }} /></li>)}
    </ul>
  );
}

/** 水星现在有没有逆行，一句话回答 */
export function MercuryNow({ made, list, words }: { made: number; list: Retrograde[]; words: { yes: string; no: string } }) {
  const now = useNow(made);
  const near = list.find((r) => r.end > now);
  if (!near) return null;
  return <Fill text={near.start <= now ? words.yes : words.no} with={{ from: <When at={near.start} as="date" />, to: <When at={near.end} as="date" /> }} />;
}
