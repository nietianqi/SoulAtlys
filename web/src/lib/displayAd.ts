import { ADSENSE, adsenseQueue, load, testing, withdraw } from "./googleScript.ts";

/** 给页面上的 ins 要一条展示广告。返回离开页面时的收尾 */
export function showDisplay(ins: HTMLElement, failed: () => void): () => void {
  if (!ins.dataset.asked) {
    ins.dataset.asked = "1";
    if (testing()) ins.dataset.adtest = "on";
    const queue = adsenseQueue();
    const entry = {};
    const stop = () => {
      withdraw(queue, entry);
      failed();
    };
    try {
      queue.push(entry);
      load(ADSENSE + ins.dataset.adClient, stop, testing());
    } catch {
      stop();
    }
  }
  return leaveByFullLoad();
}

/**
 * 站内跳转不会卸掉谷歌的脚本，它会跟着用户进到日记、测评和求助页。
 * 所以离开有固定广告的页面时整页打开下一页：点链接直接整页打开，返回键等其他方式到了新页面再刷新一次。
 */
function leaveByFullLoad(): () => void {
  const { pathname, origin } = window.location;
  const click = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!a || a.target || a.origin !== origin || a.pathname === pathname) return;
    // 站内链接看到 defaultPrevented 就不再自己跳转，链接上的 onClick 照常执行
    e.preventDefault();
    window.setTimeout(() => window.location.assign(a.href));
  };
  window.addEventListener("click", click, true);
  return () => {
    window.removeEventListener("click", click, true);
    if (window.location.pathname !== pathname) window.location.reload();
  };
}
