"use client";

import { useEffect } from "react";

const SEEN = "sa.serif";
const QUIET = 1000;
const LATEST = 8000;

/**
 * 页面先用系统自带的衬线字体显示，字体到了再换上。写在布局里会挡住每一页的首次显示。
 * 字体文件多，马上取会占满连接，慢网络上点标签要等几秒，所以等一秒没有新的下载完成再取，最晚八秒。
 * 这次打开网站已经取过的，浏览器有缓存，不用等。
 */
export function SerifFont() {
  useEffect(() => {
    let timer = 0;
    const load = () => {
      stop();
      // 取不到就一直用系统字体
      import("@/lib/serif").then((m) => {
        document.documentElement.style.setProperty("--font-noto-serif", m.serif.style.fontFamily);
        sessionStorage.setItem(SEEN, "1");
      }).catch(() => undefined);
    };
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(load, QUIET);
    };
    const watch = new PerformanceObserver(wait);
    const latest = window.setTimeout(load, LATEST);
    const stop = () => {
      window.clearTimeout(timer);
      window.clearTimeout(latest);
      watch.disconnect();
    };
    if (sessionStorage.getItem(SEEN)) load();
    else {
      watch.observe({ type: "resource" });
      wait();
    }
    return stop;
  }, []);
  return null;
}
