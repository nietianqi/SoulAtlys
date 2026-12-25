import { isLocale } from "../i18n/config.ts";

/**
 * 匿名的来访统计：看每种来法里有多少人用了工具、多少人注册。
 * 发给后端的只有语言、来源的种类、先打开的公开页面和做到哪一步，后端把当天的总数加一。
 * 不带设备编号、登录凭证和 Cookie，来源网址也不发。请求发不出去就算了，不影响页面。
 */
type Step = "VISIT" | "USE" | "JOIN";
type Visit = { lang: string; source: string; page: string; done: Step[] };

/** 只留在这个标签页里。不用 sa. 开头，退出登录时不清，免得同一个人算成两次来访 */
const KEY = "visit";

const ENGINES: [string, RegExp][] = [
  ["AI", /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|copilot\.microsoft\.com|gemini\.google\.com|claude\.ai|doubao\.com|deepseek\.com|kimi\.com)$/],
  ["GOOGLE", /^(www\.)?google\.(com|co)?(\.?[a-z]{2})?$/],
  ["BING", /(^|\.)bing\.com$/],
  ["YAHOO", /(^|\.)search\.yahoo\.(com|co\.jp)$/],
  ["BAIDU", /(^|\.)baidu\.com$/],
  ["NAVER", /(^|\.)search\.naver\.com$/],
  ["SEARCH", /(^|\.)(sogou\.com|so\.com|sm\.cn|search\.daum\.net|duckduckgo\.com|ecosia\.org|search\.brave\.com|startpage\.com|yandex\.(com|ru))$/],
];

/** 来源的种类。从本站自己的页面打开的返回 null，不算一次新的来访 */
export function sourceOf(referrer: string, host: string): string | null {
  if (!referrer) return "DIRECT";
  let from: string;
  try {
    from = new URL(referrer).hostname;
  } catch {
    return "DIRECT";
  }
  if (from === host) return null;
  return ENGINES.find(([, pattern]) => pattern.test(from))?.[0] ?? "LINK";
}

const USES = [
  /^\/(answer-book\/open|matters\/draw|lenormand\/daily|lots\/daily|tarot\/daily|entries|pairs)$/,
  /^\/(matters\/\d+\/draw|tarot\/spreads\/[\w-]+|quizzes\/[\w-]+\/attempts|pairs\/invite\/[^/]+)$/,
];
/** 这个提交算不算用了一次工具：抽牌、抽签、做完测评、写下一条心事 */
export const isUse = (path: string) => USES.some((pattern) => pattern.test(path));

const read = (): Visit | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
};

/** 每个标签页里，来访、用工具、注册各只算一次。没有算过来访的不往下算，这样后两个数不会比来访多 */
function report(step: Step, visit = read()) {
  if (!visit || visit.done.includes(step)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...visit, done: [...visit.done, step] }));
  } catch {
    return;
  }
  const { lang, source, page } = visit;
  void fetch("/api/visits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step, lang, source, page }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => undefined);
}

/** 打开网站时调用一次。浏览器说了不要跟踪的不算 */
export function countVisit() {
  const { globalPrivacyControl, doNotTrack, webdriver } = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (globalPrivacyControl || doNotTrack === "1" || webdriver || read()) return;
  const [, lang, ...rest] = location.pathname.split("/");
  const source = sourceOf(document.referrer, location.hostname);
  if (!source || !isLocale(lang)) return;
  // 不收录的页面（报告、预约、记录这些）只算来过，不发是哪一页
  const open = /^index/.test(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content ?? "");
  report("VISIT", { lang, source, page: open ? `/${rest.join("/")}` : "", done: [] });
}

export const countUse = () => report("USE");
export const countJoin = () => report("JOIN");
