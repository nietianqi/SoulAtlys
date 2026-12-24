// 天象计算：月亮在哪个星座、新月满月、行星逆行、一周里各星体走到哪里。不依赖 React，可以在 Node 里直接测试。
// 用地心视黄经和当天的春分点（回归黄道），和西洋占星的历表一致。和 NASA JPL 的核对见 sky.test.ts。
import { Body, Ecliptic, GeoVector, SearchMoonPhase } from "astronomy-engine";

const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export const PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
export type Planet = (typeof PLANETS)[number];
type Star = Planet | "Sun" | "Moon";

const wrap = (deg: number) => ((deg % 360) + 360) % 360;

/** 黄经，0～360 度，0 是白羊座的起点 */
export function longitude(star: Star, ms: number): number {
  return wrap(Ecliptic(GeoVector(Body[star], new Date(ms), true)).elon);
}

/** 0 是白羊座，11 是双鱼座 */
export const signAt = (star: Star, ms: number) => Math.floor(longitude(star, ms) / 30);

/** 是不是在逆行：前后一小时的黄经在变小 */
export function isRetrograde(star: Planet, ms: number): boolean {
  return ((longitude(star, ms + HOUR) - longitude(star, ms - HOUR) + 540) % 360) - 180 < 0;
}

/** state 在 a 和 b 之间变了一次，找出变化的那一刻，精确到秒 */
function turning<T>(state: (ms: number) => T, a: number, b: number): number {
  const before = state(a);
  while (b - a > 1000) {
    const mid = Math.floor((a + b) / 2);
    if (state(mid) === before) a = mid;
    else b = mid;
  }
  return b;
}

export type Move = { at: number; sign: number };

/** 一段时间里换星座的时刻。第一项是开始时所在的星座，at 是它进入的时刻 */
export function moves(star: Star, start: number, end: number): Move[] {
  const step = star === "Moon" ? 6 * HOUR : DAY;
  const sign = (ms: number) => signAt(star, ms);
  let entered = start;
  while (sign(entered) === sign(start)) entered -= step;
  const out: Move[] = [{ at: turning(sign, entered, entered + step), sign: sign(start) }];
  for (let a = start; a < end; a += step) {
    const b = Math.min(a + step, end);
    if (sign(b) !== sign(a)) out.push({ at: turning(sign, a, b), sign: sign(b) });
  }
  return out;
}

export type Retrograde = { start: number; end: number; from: number; to: number };

/** 和这段时间有重叠的逆行，包括已经开始的和还没结束的 */
export function retrogrades(star: Planet, start: number, end: number): Retrograde[] {
  const back = (ms: number) => isRetrograde(star, ms);
  const out: Retrograde[] = [];
  let at = start;
  while (back(at)) at -= DAY;
  while (at < end) {
    if (!back(at + DAY)) {
      at += DAY;
      continue;
    }
    const begin = turning(back, at, at + DAY);
    at += DAY;
    while (back(at + DAY)) at += DAY;
    const finish = turning(back, at, at + DAY);
    at += DAY;
    if (begin < end) out.push({ start: begin, end: finish, from: signAt(star, begin), to: signAt(star, finish) });
  }
  return out;
}

/** 0 新月，1 上弦，2 满月，3 下弦 */
export type Phase = { at: number; phase: 0 | 1 | 2 | 3; sign: number };

export function phases(start: number, end: number): Phase[] {
  const out: Phase[] = [];
  for (const phase of [0, 1, 2, 3] as const) {
    for (let from = start; ; ) {
      const found = SearchMoonPhase(phase * 90, new Date(from), 40);
      if (!found || found.date.getTime() >= end) break;
      const at = found.date.getTime();
      out.push({ at, phase, sign: signAt("Moon", at) });
      from = at + 20 * DAY;
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** 整宫制：把自己的星座当第 1 宫，往后数到 12。返回 0～11 */
export const houseOf = (own: number, sign: number) => (sign - own + 12) % 12;

const TOKYO = 9 * HOUR;
/** 所在这一周的开始：东京时间星期一零点 */
export function weekStart(ms: number): number {
  const days = Math.floor((ms + TOKYO) / DAY);
  return (days - ((days + 3) % 7)) * DAY - TOKYO;
}

export const WEEK_STARS = ["Sun", "Mercury", "Venus", "Mars"] as const;
export type WeekStar = (typeof WEEK_STARS)[number];
export type Week = {
  start: number;
  end: number;
  /** 这一周在哪个星座；周中换了星座就有两项 */
  stars: { star: WeekStar; moves: Move[]; retrograde: boolean }[];
  moon: Move[];
  /** 这一周的新月或满月 */
  lunation: Phase | null;
  /** 这一周开始或结束的水星、金星、火星逆行 */
  turns: { star: WeekStar; at: number; begins: boolean }[];
};

export function weekSky(ms: number): Week {
  const start = weekStart(ms);
  const end = start + 7 * DAY;
  const stars = WEEK_STARS.map((star) => ({ star, moves: moves(star, start, end), retrograde: star !== "Sun" && isRetrograde(star, start + 3.5 * DAY) }));
  const turns = (["Mercury", "Venus", "Mars"] as const).flatMap((star) =>
    retrogrades(star, start, end).flatMap((r) => [
      { star, at: r.start, begins: true },
      { star, at: r.end, begins: false },
    ]),
  ).filter((turn) => turn.at >= start && turn.at < end);
  return { start, end, stars, moon: moves("Moon", start, end), lunation: phases(start, end).find((p) => p.phase % 2 === 0) ?? null, turns };
}

/** 本周最该看的宫位：有新月或满月就看它落在哪里，没有就看星期四中午月亮在哪里 */
export function focusSign(week: Week): number {
  return week.lunation?.sign ?? signAt("Moon", week.start + 3.5 * DAY);
}

/** 太阳哪一刻进入、哪一刻离开这个星座。year 是太阳进入的那一年 */
export function sunStay(sign: number, year: number): { start: number; end: number } {
  // 太阳每年 3 月 20 日左右进入白羊座，之后每个星座约 30.4 天
  const near = Date.UTC(year, 2, 5) + ((sign > 9 ? sign - 12 : sign) * 30.44 + 0) * DAY;
  const [, entry, leave] = moves("Sun", near, near + 62 * DAY);
  return { start: entry.at, end: leave.at };
}

/** 月亮比太阳多走了多少度，画月相用 */
export const moonAngle = (ms: number) => wrap(longitude("Moon", ms) - longitude("Sun", ms));

/** 现在这一次，或者下一次太阳经过这个星座 */
export function sunStayNow(sign: number, now: number): { start: number; end: number } {
  const year = new Date(now).getUTCFullYear();
  return [year - 1, year].map((y) => sunStay(sign, y)).find((stay) => stay.end > now) ?? sunStay(sign, year + 1);
}
