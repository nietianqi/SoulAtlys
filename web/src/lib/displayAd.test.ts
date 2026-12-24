import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { displaySlot } from "./adsense.ts";
import { arrived, unguard } from "./adGuard.ts";
import { showDisplay } from "./displayAd.ts";

const SRC = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456";
type Click = { defaultPrevented: boolean; button: number; ctrlKey?: boolean; target: object; preventDefault(): void };
let scripts: { src: string; fail: () => void }[];
let clicks: ((e: Click) => void)[];
let opened: string[];
let reloads: number;
let win: { adsbygoogle?: object[] & { requestNonPersonalizedAds?: number }; location: { pathname: string } };

beforeEach(() => {
  scripts = []; clicks = []; opened = []; reloads = 0;
  win = {
    setTimeout: (run: () => void) => run(),
    addEventListener: (_: string, run: (e: Click) => void) => clicks.push(run),
    removeEventListener: (_: string, run: (e: Click) => void) => { clicks = clicks.filter((c) => c !== run); },
    location: { hostname: "example.test", origin: "https://example.test", pathname: "/ja/outlook", assign: (url: string) => opened.push(url), reload: () => { reloads++; } },
  } as unknown as typeof win;
  Object.assign(globalThis, {
    window: win,
    document: {
      querySelector: () => null,
      createElement: () => ({ src: "", fail() {}, setAttribute() {}, remove() {}, addEventListener(_: string, run: () => void) { this.fail = run; } }),
      head: { append: (s: (typeof scripts)[number]) => scripts.push(s) },
    },
  });
});
afterEach(() => {
  unguard();
  Object.assign(globalThis, { window: undefined, document: undefined });
});

const place = () => ({ dataset: { adClient: "ca-pub-1234567890123456" } }) as unknown as HTMLElement;
function click(link: object, extra: Partial<Click> = {}) {
  const e: Click = { defaultPrevented: false, button: 0, target: { closest: () => link }, preventDefault() { this.defaultPrevented = true; }, ...extra };
  clicks.forEach((run) => run(e));
  return e.defaultPrevented;
}

test("the display unit number is checked and optional", () => {
  assert.equal(displaySlot(""), null);
  assert.equal(displaySlot(undefined), null);
  assert.equal(displaySlot("1234567890"), "1234567890");
  for (const bad of ["ca-pub-1234567890123456/1234567890", "123", "12345678x"]) assert.throws(() => displaySlot(bad));
});

test("one place asks for one non-personalized ad", () => {
  const ins = place();
  showDisplay(ins, assert.fail);
  showDisplay(ins, assert.fail);
  assert.equal(win.adsbygoogle!.length, 1);
  assert.equal(win.adsbygoogle!.requestNonPersonalizedAds, 1);
  assert.deepEqual(scripts.map((s) => s.src), [SRC]);
  assert.equal(reloads, 0);
});

test("a blocked script hides the place and leaves no request behind", () => {
  let failed = 0;
  showDisplay(place(), () => { failed++; });
  scripts[0].fail();
  assert.equal(failed, 1);
  assert.equal(win.adsbygoogle!.length, 0);
});

test("public knowledge pages switch without a full load, everything else drops Google's script", () => {
  showDisplay(place(), assert.fail);
  const to = (pathname: string) => ({ origin: "https://example.test", pathname, href: `https://example.test${pathname}`, target: "" });
  for (const path of ["/ja/tarot/guide", "/ja/tarot/cards/fool", "/ja/tarot/spreads/celtic", "/ja/zodiac", "/ja/zodiac/aries", "/ja/sky/moon-phases", "/ja/library"]) {
    assert.equal(click(to(path)), false, path);
    arrived(path);
  }
  assert.equal(reloads, 0);
  const away = ["/ja", "/ja/explore", "/ja/journal/new", "/ja/quiz/boundaries", "/ja/community", "/ja/me", "/ja/help", "/ja/tarot/daily", "/ja/tarot/spread", "/ja/japan/lonely"];
  for (const path of away) assert.equal(click(to(path)), true, path);
  assert.deepEqual(opened, away.map((p) => to(p).href));
  // 新标签页、外部链接、同一页和不是链接的地方不管
  const link = to("/ja/me");
  assert.equal(click(link, { ctrlKey: true }), false);
  assert.equal(click({ ...link, target: "_blank" }), false);
  assert.equal(click({ ...link, origin: "https://other.test" }), false);
  assert.equal(click({ ...link, pathname: "/ja/outlook" }), false);
  assert.equal(click(null as unknown as object), false);
  // 返回键没有经过链接
  arrived("/ja/explore");
  assert.equal(reloads, 1);
});

test("without Google's script nothing is reloaded", () => {
  arrived("/ja/journal/new");
  assert.equal(reloads, 0);
  showDisplay(place(), () => {});
  scripts[0].fail();
  assert.equal(clicks.length, 0);
  arrived("/ja/journal/new");
  assert.equal(reloads, 0);
});
