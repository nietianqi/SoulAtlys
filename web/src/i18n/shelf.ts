import { locales, type Locale } from "./config.ts";

// 正式网站里，文字不打进脚本，每种语言一个文件（内容见 dict.ts）。这里负责在浏览器里等它到、从里面取。
// 开发时（pnpm dev）不用这套，文字直接在脚本里，改了马上能看到。

type Shelf = Partial<Record<Locale, Record<string, unknown>>>;
const shelf = () => ((globalThis as { saTexts?: Shelf }).saTexts ??= {});

/** scripts/text-loader.mjs 把文字文件换成 onShelf("名字")，用法不变：unlock[locale] */
export function onShelf(name: string): Record<Locale, unknown> {
  const take = (locale: Locale) => () => {
    const texts = shelf()[locale];
    if (!texts) throw new Error(`${name}：还没有 ${locale} 的文字`);
    return texts[name];
  };
  return Object.defineProperties({}, Object.fromEntries(locales.map((l) => [l, { get: take(l) }]))) as Record<Locale, unknown>;
}

const waiting = new Map<Locale, Promise<void>>();
/** 这么久还没到就再要一次，最多要几次 */
const PATIENCE = 4000;
const TRIES = 5;

/**
 * 一开始就到了返回 null，没到返回一个等它的 Promise。
 * 等过的一直返回同一个：到了以后 React 会把组件重画一次，这时改成返回 null 就少走一步 use，它会报错并把整页重做。
 */
export function textsReady(locale: Locale, src: string): Promise<void> | null {
  let wait = waiting.get(locale);
  if (!wait && shelf()[locale]) return null;
  if (!wait) {
    wait = new Promise<void>((done, fail) => {
      let tries = 0;
      const ask = () => {
        if (tries++ >= TRIES) return end(() => fail(new Error(`${locale} 的文字没有加载出来`)));
        // 网页里已经写了同一个地址的 <script>，先等它。失败的事件可能在这之前就发生了，所以只看时间，不听事件
        if (tries > 1 || !document.querySelector(`script[src="${src}"]`)) {
          const tag = document.createElement("script");
          tag.src = tries > 1 ? `${src}?try=${tries}` : src;
          document.head.append(tag);
        }
      };
      const timer = window.setInterval(ask, PATIENCE);
      const arrived = () => shelf()[locale] && end(done);
      const end = (then: () => void) => {
        window.clearInterval(timer);
        window.removeEventListener("sa-texts", arrived);
        then();
      };
      window.addEventListener("sa-texts", arrived);
      ask();
    });
    waiting.set(locale, wait);
    // 没加载出来的不留着，下次还能再试
    wait.catch(() => waiting.delete(locale));
  }
  return wait;
}
