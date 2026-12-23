// 占卜里在设备上完成的计算。生日只在这里用，不上传（PRD F04、F13）。
// 这个文件不依赖 React 和别的模块，可以直接用 node --test 测试。

/** 生日是否是真实存在、且不晚于今天（东京时间）的日期 */
export function isValidBirthday(year: number, month: number, day: number, today: Date = new Date()): boolean {
  if (![year, month, day].every(Number.isInteger)) return false;
  if (year < 1900 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
  const [ty, tm, td] = tokyoDateParts(today);
  return date.getTime() <= Date.UTC(ty, tm - 1, td);
}

/** 月和日是否存在（星座只用月日，2 月 29 日也算） */
export function isValidMonthDay(month: number, day: number): boolean {
  return isValidBirthday(2000, month, day, new Date(Date.UTC(2001, 0, 1)));
}

/**
 * 生命灵数：生日的各位数字相加，直到剩下一位数；中途得到 11、22、33 时保留。
 * 例：1992-08-14 → 34 → 7；1978-01-03 → 29 → 11（PRD T04-8）。
 */
export function lifePathNumber(year: number, month: number, day: number): number {
  const steps = lifePathSteps(year, month, day);
  return steps[steps.length - 1].sum;
}

/** 每一步相加的数字和结果，用于在结果页展示算法 */
export function lifePathSteps(year: number, month: number, day: number): { digits: string; sum: number }[] {
  const steps = [{ digits: `${year}${pad(month)}${pad(day)}`, sum: 0 }];
  steps[0].sum = digitSum(steps[0].digits);
  let n = steps[0].sum;
  while (n > 9 && n !== 11 && n !== 22 && n !== 33) {
    const digits = String(n);
    n = digitSum(digits);
    steps.push({ digits, sum: n });
  }
  return steps;
}

type SignRange = { code: string; from: string; to: string };

/** 按固定日期表找星座。from、to 为 MM-DD；摩羯座跨年 */
export function signFor(month: number, day: number, signs: SignRange[]): string | null {
  const key = `${pad(month)}-${pad(day)}`;
  for (const s of signs) {
    const wraps = s.from > s.to;
    const inside = wraps ? key >= s.from || key <= s.to : key >= s.from && key <= s.to;
    if (inside) return s.code;
  }
  return null;
}

/** 文字里是否有危机词。和服务端一致：不区分大小写，包含即命中 */
export function hitsCrisis(text: string, terms: string[]): boolean {
  const t = text.toLowerCase();
  return terms.some((term) => term && t.includes(term.toLowerCase()));
}

/** 按字计算长度（emoji 等算一个字） */
export function charCount(text: string): number {
  return Array.from(text).length;
}

/** 大致显示宽度（以字号为单位）：中日韩文字算 1，其他字符算 0.55 */
export function displayWidth(text: string): number {
  let width = 0;
  for (const ch of text) width += /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(ch) ? 1 : 0.55;
  return width;
}

/**
 * 让一行文字放进 maxWidth 像素的字号，在 min 和 max 之间取整。
 * tracking 是字间距，以字号的倍数计（Tailwind 的 tracking-[0.12em] 即 0.12）。
 */
export function fitFontSize(text: string, maxWidth: number, max: number, min: number, tracking = 0): number {
  const units = displayWidth(text) + tracking * charCount(text);
  if (units <= 0) return max;
  return Math.max(min, Math.min(max, Math.floor(maxWidth / units)));
}

/** 英文界面里牌名和英文名相同，第二行就不再重复 */
export function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** 0 到 n-1 的均匀随机数 */
export function randomIndex(n: number): number {
  const max = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= max);
  return buf[0] % n;
}

function digitSum(digits: string): number {
  let sum = 0;
  for (const c of digits) sum += Number(c);
  return sum;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function tokyoDateParts(now: Date): [number, number, number] {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [y, m, d] = parts.split("-").map(Number);
  return [y, m, d];
}

// Only use sign codes present in the current catalog.
export function forecastChoice(signs: readonly {code:string}[], requested?: string | null, recent?: string | null) {
  return [requested, recent].find(code => code && signs.some(s => s.code === code)) ?? signs[0]?.code;
}

/** Three independent twelve-sided dice, always rolled on the device. */
export function rollAstro(pick = randomIndex): [number, number, number] {
  return [pick(12), pick(12), pick(12)];
}

/** One question per card, the whole deck in random order. The learner can stop at any point. */
export function lesson(cards: { keyword: string }[], pick = randomIndex) {
  const remaining = cards.map((_, i) => i);
  const keywords = [...new Set(cards.map(c => c.keyword))];
  if (keywords.length < 3) return [];
  return cards.map(() => {
    const index = remaining.splice(pick(remaining.length), 1)[0];
    const correct = cards[index].keyword;
    const others = keywords.filter(k => k !== correct);
    const choices = [others.splice(pick(others.length), 1)[0], others[pick(others.length)]];
    choices.splice(pick(3), 0, correct);
    return { index, choices };
  });
}

/** 普通发帖、树洞、编辑或其他类型入口，不继承上次临时结果。 */
export function selectedShare<T extends { kind: string }>(query: URLSearchParams | undefined, draft: T | null) {
  if (!query || query.has("edit") || query.has("kind") || !draft) return null;
  const source = query.get("attach");
  return (source === "TAROT" || source === "QUIZ") && source === draft.kind ? draft : null;
}

/** 两个黄经的最小夹角，仅匹配五类主要相位。 */
export function aspect(a:number,b:number) {
  if (![a,b].every(v=>Number.isFinite(v) && v>=0 && v<360)) return null;
  const distance = Math.abs(a-b);
  const angle = Math.min(distance,360-distance);
  const index = [0,60,90,120,180].findIndex(v=>Math.abs(angle-v)<=6);
  return index<0 ? null : {index,angle};
}
