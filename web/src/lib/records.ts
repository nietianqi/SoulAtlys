// 记录、回顾提醒和情绪日历用到的日期计算（PRD F03）。只用 Date 和 Intl，方便在 Node 里直接测试。

/** 记录的主题沿用社区七个板块（也是专业测评的七个方向），不选就是“其他” */
export const TOPICS = ["LOVE", "JAPAN_LIFE", "EMOTION", "FAMILY", "PEOPLE", "WORK", "SELF"] as const;
export type Topic = (typeof TOPICS)[number];

/** 提醒最远可以设到 90 天后（与服务端一致） */
export const MAX_REMIND_DAYS = 90;

/** 东京日期，格式 yyyy-mm-dd。情绪日历和每日次数都按东京日期 */
export function tokyoDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** 默认的回顾提醒：3 天后的同一当地时间（PRD F03“移动网页的提醒渠道”） */
export function defaultReminder(now: Date): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + 3);
  d.setSeconds(0, 0);
  return d;
}

/** 提醒时间要在现在之后、90 天以内 */
export function reminderOk(at: Date, now: Date): boolean {
  const ms = at.getTime() - now.getTime();
  return ms > 0 && ms <= MAX_REMIND_DAYS * 24 * 3600 * 1000;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** datetime-local 输入框的值（设备当地时间） */
export function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 读取 datetime-local 输入框（按设备当地时间解析），无效时返回 null */
export function fromLocalInput(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 月份 yyyy-mm 加减 */
export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** 某月的第一天和最后一天 */
export function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${pad(last)}` };
}

/** 月历的格子：周一开头，每格是 yyyy-mm-dd，月前月后用 null 补齐到整周 */
export function monthCells(ym: string): (string | null)[] {
  const [y, m] = ym.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day++) cells.push(`${ym}-${pad(day)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** 两个东京日期相差几天（b − a） */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** 只组装本人实际填写的段落，不把空题或测评结果写入心事。 */
export function reflectionBody(answers: readonly string[], prompts: readonly string[]) {
  const [fact, feeling, thought, alternative, nextStep] = answers.map(x => x.trim());
  return {
    fact,
    feeling: [feeling, thought, alternative]
      .map((text, i) => text ? prompts[i+1] + "\n" + text : "")
      .filter(Boolean).join("\n\n"),
    nextStep,
  };
}

/** 与会前输入框一致，计入换行，不截断已有文字。 */
export function appendGoal(draft: string, goal: string) {
  if (draft.includes(goal)) return null;
  const text = [draft.trim(), goal].filter(Boolean).join("\n");
  return text.length <= 200 ? text : null;
}
