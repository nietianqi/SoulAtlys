import { useEffect, useSyncExternalStore } from "react";

let mark: string | null = null;
const listeners = new Set<() => void>();

/** 记下“刚抽到”的那张牌，只有这一次翻牌才播特效。只放在内存里，刷新或再次查看都不会重播 */
export function markFresh(value: string | null) {
  mark = value;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useFresh(value: string | undefined) {
  const fresh = useSyncExternalStore(subscribe, () => mark, () => null) === value && value !== undefined;
  useEffect(() => {
    if (!fresh) return;
    const timer = window.setTimeout(() => markFresh(null), 4000);
    return () => window.clearTimeout(timer);
  }, [fresh]);
  return fresh;
}

export const sleep = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));

/** 翻牌前先把牌面读进来，免得转到正面还是空白。最多等 1.5 秒 */
export function loadCard(number: number) {
  const image = new Image();
  image.src = `/deck/${number}.svg`;
  return Promise.race([image.decode().catch(() => {}), sleep(1.5)]);
}
