import { guard, unguard } from "./adGuard.ts";

export type AdsQueue = { push(entry: object): unknown; requestNonPersonalizedAds?: number };

export const ADSENSE = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=";

/** 本地和开发环境只要测试广告，不计展示和点击 */
export const testing = () => process.env.NODE_ENV !== "production" || window.location.hostname === "localhost";

/** AdSense 的请求队列。只要非个性化广告 */
export function adsenseQueue(): AdsQueue {
  const w = window as unknown as { adsbygoogle?: AdsQueue };
  const queue = (w.adsbygoogle ??= [] as AdsQueue);
  queue.requestNonPersonalizedAds = 1;
  return queue;
}

/** 脚本还没加载时队列是普通数组。没用上的请求拿掉，下次不会多要一段 */
export function withdraw(queue: AdsQueue, entry: object) {
  if (Array.isArray(queue) && queue.includes(entry)) queue.splice(queue.indexOf(entry), 1);
}

export function load(src: string, failed: () => void, test = false) {
  const old = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (old) return old.addEventListener("error", failed);
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  s.crossOrigin = "anonymous";
  if (test) s.setAttribute("data-adtest", "on");
  s.addEventListener("error", () => {
    // 移除后下次还能重试
    s.remove();
    unguard();
    failed();
  });
  document.head.append(s);
  // 从这时起，去不该带着它的页面要整页打开
  guard();
}
