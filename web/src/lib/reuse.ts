// 接口结果的短时间复用。只存在内存里，关掉网页、换账号就没有了，不写进浏览器存储。
// 不写在 RULES 里的接口一律不复用，每次都重新取：订单、付款、预约详情、会谈、日记正文、报告、隐私和运营后台。

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

type Rule = {
  path: RegExp;
  /** 这么久以内直接用，不再请求 */
  fresh: number;
  /** 过了 fresh 但还在这个时间内：先显示旧的，同时重新取。不写就和 fresh 一样 */
  show?: number;
  /** 所有人看到的都一样，用户自己提交什么都不会改变它 */
  fixed?: boolean;
};

const RULES: Rule[] = [
  // 写在程序里的内容，更新网站才会变
  { path: /^\/(tarot\/guide|zodiac|zodiac\/\w+|numerology\/\d+|pairs\/questions|safety\/terms)$/, fresh: HOUR, fixed: true },
  { path: /^\/zodiac\/\w+\/outlook\?/, fresh: HOUR, fixed: true },
  // 测评会上下线，提交时后端还会再查一次
  { path: /^\/(quizzes|pairs\/open)$/, fresh: 5 * MINUTE, fixed: true },
  { path: /^\/quizzes\/[\w-]+$/, fresh: 5 * MINUTE },
  { path: /^\/community\/meta$/, fresh: 5 * MINUTE, fixed: true },
  { path: /^\/community\/posts\?/, fresh: 20 * SECOND, show: 5 * MINUTE },
  { path: /^\/talk\/open$/, fresh: 30 * SECOND },
  // 可约时段变得快，下单时后端再查一次
  { path: /^\/talk\/(matches\?|providers\/\d+$)/, fresh: 10 * SECOND },
  // 自己的资料。自己改过任何东西就全部作废，所以只可能晚看到别人或另一台设备的改动
  { path: /^\/(me\/birthday|auth\/password|portrait|community\/(profile|companion)|work\/me|ops\/me|entries\/pending|matters|plans|growth|talk\/(people|waitlist|followups\/due|bookings\/upcoming)|readings\/back|notifications\/unread)$/, fresh: 20 * SECOND, show: 10 * MINUTE },
  { path: /^\/moods\?/, fresh: 20 * SECOND, show: 10 * MINUTE },
  { path: /^\/tarot\/daily$/, fresh: 20 * SECOND },
];
const MOST = 80;

export type Kept = { data: unknown; at: number; rule: Rule };
type Flight = { promise: Promise<unknown>; waiting: number; stop: AbortController };

const kept = new Map<string, Kept>();
const flights = new Map<string, Flight>();
let era = 0;

export const ruleOf = (path: string) => RULES.find((r) => r.path.test(path));

/** 现在能先拿来显示的结果，没有就是 null */
export function peek(key: string): Kept | null {
  const old = kept.get(key);
  return old && Date.now() - old.at < (old.rule.show ?? old.rule.fresh) ? old : null;
}

export function keep(key: string, path: string, data: unknown) {
  const rule = ruleOf(path);
  if (!rule) return;
  kept.delete(key);
  kept.set(key, { data, at: Date.now(), rule });
  if (kept.size > MOST) kept.delete(kept.keys().next().value!);
}

/**
 * 取一个接口。还新鲜就直接给；同一时间有人在取同一个，就等同一个结果，不发第二次。
 * leave 表示不再需要：没有别人在等、取回来也不能复用的，就把请求停掉。
 */
export function take<T>(key: string, path: string, get: (signal: AbortSignal) => Promise<T>, again = false): { promise: Promise<T>; leave: () => void } {
  const old = again ? null : kept.get(key);
  if (old && Date.now() - old.at < old.rule.fresh) return { promise: Promise.resolve(old.data as T), leave() {} };
  let flight = flights.get(key);
  if (!flight) {
    const stop = new AbortController();
    const started = era;
    const promise = get(stop.signal).then((data) => {
      // 取的过程中用户提交过东西，这个结果可能是提交前的，不留
      if (started === era) keep(key, path, data);
      return data;
    }).finally(() => {
      if (flights.get(key) === flight) flights.delete(key);
    });
    flight = { promise, waiting: 0, stop };
    flights.set(key, flight);
  }
  const mine = flight;
  mine.waiting++;
  let left = false;
  return {
    promise: mine.promise as Promise<T>,
    leave() {
      if (left) return;
      left = true;
      if (--mine.waiting || ruleOf(path)) return;
      if (flights.get(key) === mine) flights.delete(key);
      mine.stop.abort();
    },
  };
}

/** 作废。用户提交过东西之后只留下和他无关的内容；换账号、运营后台改过内容时全部清掉 */
export function forget(all = false) {
  era++;
  flights.clear();
  for (const [key, { rule }] of kept) if (all || !rule.fixed) kept.delete(key);
}
