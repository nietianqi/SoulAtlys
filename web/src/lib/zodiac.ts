// 十二星座的网址、符号和固定日期表。和服务端的 zodiac.json 一致，由 zodiac.test.ts 核对。顺序是白羊座到双鱼座。
export const SIGN_SLUGS = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"] as const;
export type SignSlug = (typeof SIGN_SLUGS)[number];

/** 后面的 U+FE0E 让系统显示成文字符号，不要变成彩色图标 */
export const SIGN_GLYPHS = [..."♈♉♊♋♌♍♎♏♐♑♒♓"].map((c) => `${c}\uFE0E`);

/** 从哪天开始，月和日 */
const STARTS = [[3, 21], [4, 20], [5, 21], [6, 22], [7, 23], [8, 23], [9, 23], [10, 24], [11, 23], [12, 22], [1, 20], [2, 19]] as const;

/** 守护星在 i18n/stars.ts 的 bodies 里的位置 */
export const RULERS = [4, 3, 2, 1, 0, 2, 3, 9, 5, 6, 7, 8] as const;

export const signIndex = (slug: string) => (SIGN_SLUGS as readonly string[]).indexOf(slug);

/** 开始和结束的那一天，当作 UTC 的 2000 年 */
export function signDates(index: number): { from: number; to: number } {
  const [m, d] = STARTS[index];
  const [nextM, nextD] = STARTS[(index + 1) % 12];
  return { from: Date.UTC(2000, m - 1, d), to: Date.UTC(2000, nextM - 1, nextD - 1) };
}

/** 按固定日期表，这一天是第几个星座 */
export function signOfDay(month: number, day: number): number {
  const at = month * 100 + day;
  // 从最后一个开始的往前找；一月一日到摩羯座结束，接的是去年十二月开始的摩羯座
  const order = STARTS.map(([m, d], i) => ({ i, start: m * 100 + d })).sort((a, b) => b.start - a.start);
  return (order.find((s) => s.start <= at) ?? order[0]).i;
}
