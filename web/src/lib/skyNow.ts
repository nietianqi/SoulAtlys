import { cacheLife } from "next/cache";
import { DAY, moonAngle, moves, phases, PLANETS, retrogrades, weekSky, type Planet, type Retrograde } from "./sky";

// 和“现在”有关的天象。只在服务端用：一小时重新算一次，访问的人直接拿到算好的网页，天文计算不进浏览器。
// 网页可能比真实时间晚一些（没人访问时最多一天），所以给的都是一段时间的数据，浏览器再按真实时间挑当前的一项。

const tokyoYear = (ms: number) => new Date(ms + 9 * 3_600_000).getUTCFullYear();
const newYear = (year: number) => Date.UTC(year, 0, 1) - 9 * 3_600_000;

/** 今年和明年，按东京时间 */
export async function twoYears(): Promise<[number, number]> {
  "use cache";
  cacheLife("hours");
  const year = tokyoYear(Date.now());
  return [year, year + 1];
}

/** 大家现在说的“新的一年”是哪一年：十月起算下一年 */
export async function comingYear(): Promise<number> {
  "use cache";
  cacheLife("hours");
  const tokyo = new Date(Date.now() + 9 * 3_600_000);
  return tokyo.getUTCFullYear() + (tokyo.getUTCMonth() >= 9 ? 1 : 0);
}

export async function moonToday() {
  "use cache";
  cacheLife("hours");
  const now = Date.now();
  return {
    now,
    moves: moves("Moon", now, now + 12 * DAY),
    /** 从 now 起每天一个，中间按比例算 */
    angles: Array.from({ length: 13 }, (_, i) => moonAngle(now + i * DAY)),
    moons: phases(now, now + 62 * DAY).filter((p) => p.phase % 2 === 0),
  };
}

export async function moonCalendar() {
  "use cache";
  cacheLife("hours");
  const now = Date.now();
  const year = tokyoYear(now);
  const all = phases(newYear(year), newYear(year + 2)).filter((p) => p.phase % 2 === 0);
  return { now, years: [year, year + 1].map((y) => ({ year: y, moons: all.filter((p) => tokyoYear(p.at) === y) })) };
}

/** 今年和明年的逆行。两年里没有下一次的（金星、火星），补上再往后的第一次 */
export async function retrogradeCalendar(): Promise<{ now: number; years: [number, number]; planets: { planet: Planet; list: Retrograde[] }[] }> {
  "use cache";
  cacheLife("hours");
  const now = Date.now();
  const year = tokyoYear(now);
  const planets = PLANETS.map((planet) => {
    const list = retrogrades(planet, newYear(year), newYear(year + 2));
    if (!list.some((r) => r.start > now)) list.push(...retrogrades(planet, newYear(year + 2), newYear(year + 4)).slice(0, 1));
    return { planet, list };
  });
  return { now, years: [year, year + 1], planets };
}

export async function thisWeek() {
  "use cache";
  cacheLife("hours");
  const now = Date.now();
  return { now, week: weekSky(now) };
}
