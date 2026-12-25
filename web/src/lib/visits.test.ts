// 运行：pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { countJoin, countUse, countVisit, isUse, sourceOf } from "./visits.ts";

test("来源只分种类，本站自己的页面不算新的来访", () => {
  const from = (url: string) => sourceOf(url, "www.soulatlys.com");
  const cases: Record<string, string | null> = {
    "": "DIRECT", "bad url": "DIRECT", "https://www.soulatlys.com/ja": null,
    "https://www.google.com/": "GOOGLE", "https://www.google.co.jp/": "GOOGLE", "https://google.com.hk/": "GOOGLE", "https://www.google.de/": "GOOGLE",
    // 登录跳转回来、谷歌的其他产品不算搜索
    "https://accounts.google.com/": "LINK", "https://google.evil.com/": "LINK", "https://notbing.com/": "LINK",
    "https://gemini.google.com/": "AI", "https://chatgpt.com/": "AI",
    "https://cn.bing.com/": "BING", "https://search.yahoo.co.jp/": "YAHOO", "https://m.baidu.com/": "BAIDU", "https://m.search.naver.com/": "NAVER",
    "https://duckduckgo.com/": "SEARCH", "https://t.co/x": "LINK",
  };
  for (const [url, kind] of Object.entries(cases)) assert.equal(from(url), kind, url);
});

test("抽牌、抽签、做完测评和写心事算用了工具，登录和看内容不算", () => {
  for (const p of ["/tarot/daily", "/tarot/spreads/THREE", "/matters/draw", "/matters/12/draw", "/quizzes/big-five/attempts", "/entries", "/pairs/invite/ab-1"]) assert.ok(isUse(p), p);
  for (const p of ["/auth/email/verify", "/community/posts", "/safety/check", "/matters", "/visits", "/quizzes/big-five/report"]) assert.ok(!isUse(p), p);
});

test("每一步只报一次，不带编号和凭证；没收录的页面不发地址，不要跟踪的不算", () => {
  const sent: { url: string; init: RequestInit }[] = [];
  const box = new Map<string, string>();
  const define = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const open = (path: string, robots: string, nav = {}) => {
    sent.length = 0;
    box.clear();
    define("navigator", nav);
    define("location", { pathname: path, hostname: "www.soulatlys.com" });
    define("document", { referrer: "https://www.google.com/search?q=secret", querySelector: () => ({ content: robots }) });
    countVisit();
  };
  define("sessionStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v) });
  define("fetch", async (url: string, init: RequestInit) => { sent.push({ url, init }); });

  countUse();
  assert.equal(sent.length, 0);

  open("/ja/tarot/cards/lovers", "index, follow");
  countVisit(); countUse(); countUse(); countJoin();
  assert.deepEqual(sent.map((s) => JSON.parse(String(s.init.body))), ["VISIT", "USE", "JOIN"].map((step) => ({ step, lang: "ja", source: "GOOGLE", page: "/tarot/cards/lovers" })));
  for (const { init } of sent) {
    assert.equal(init.credentials, "omit");
    assert.deepEqual(init.headers, { "Content-Type": "application/json" });
  }

  open("/en", "index, follow");
  assert.equal(JSON.parse(String(sent[0].init.body)).page, "/");
  open("/en/bookings/abc", "noindex");
  assert.equal(JSON.parse(String(sent[0].init.body)).page, "");
  for (const nav of [{ globalPrivacyControl: true }, { doNotTrack: "1" }, { webdriver: true }]) {
    open("/en", "index, follow", nav);
    countUse();
    assert.equal(sent.length, 0);
  }
});
