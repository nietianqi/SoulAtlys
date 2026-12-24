import { ADSENSE, adsenseQueue, load, testing, withdraw } from "./googleScript.ts";

/** 给页面上的 ins 要一条展示广告，同一个 ins 只要一次。之后去哪些页面要整页打开，见 adGuard.ts */
export function showDisplay(ins: HTMLElement, failed: () => void) {
  if (ins.dataset.asked) return;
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
