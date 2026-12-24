import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { unguard } from "./adGuard.ts";
import { adsenseClient, adsTxt } from "./adsense.ts";
import { showRewarded } from "./rewardedAd.ts";

type Entry = { params: { google_ad_slot: string; google_ad_format: string; google_ad_loaded_callback: (ad: unknown) => void } };
type FakeScript = { src: string; attrs: Record<string, string>; fail: () => void; gone: boolean };
const ticket = { provider: "ADSENSE", unit: "ca-pub-1234567890123456/0987654321" };
let win: { adsbygoogle?: Entry[] & { requestNonPersonalizedAds?: number } };
let scripts: FakeScript[];

beforeEach(() => {
  scripts = [];
  win = { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, location: { hostname: "example.test", origin: "https://example.test" } } as unknown as typeof win;
  Object.assign(globalThis, {
    window: win,
    document: {
      querySelector: (q: string) => scripts.map((s) => !s.gone && q.includes(s.src) && s).find(Boolean) || null,
      createElement: () => {
        const s = { src: "", attrs: {} as Record<string, string>, gone: false, fail: () => {},
          setAttribute(k: string, v: string) { this.attrs[k] = v; },
          addEventListener(_: string, run: () => void) { this.fail = run; },
          remove() { this.gone = true; } };
        return s;
      },
      head: { append: (s: FakeScript) => scripts.push(s) },
    },
  });
});
afterEach(() => {
  unguard();
  Object.assign(globalThis, { window: undefined, document: undefined });
});

const answer = (status: string) => ({ show: (closed: (r: { status: string }) => void) => closed({ status }) });

test("AdSense results decide whether the item unlocks", async () => {
  for (const [ad, outcome] of [[answer("viewed"), "GRANTED"], [answer("dismissed"), "CLOSED"], [answer("error"), "EMPTY"], [null, "EMPTY"],
    [{ show() { throw new Error("x"); } }, "EMPTY"]] as const) {
    const shown = showRewarded(ticket);
    const entry = win.adsbygoogle!.at(-1)!;
    assert.equal(entry.params.google_ad_slot, "0987654321");
    assert.equal(entry.params.google_ad_format, "rewarded");
    entry.params.google_ad_loaded_callback(ad);
    assert.equal(await shown, outcome);
  }
  // 只加载一次脚本，只要非个性化广告
  assert.deepEqual(scripts.map((s) => s.src), ["https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456"]);
  assert.equal(win.adsbygoogle!.requestNonPersonalizedAds, 1);
});

test("a blocked AdSense script falls back and can be tried again", async () => {
  const first = showRewarded(ticket);
  scripts[0].fail();
  assert.equal(await first, "EMPTY");
  assert.equal(win.adsbygoogle!.length, 0);
  const second = showRewarded(ticket);
  assert.equal(scripts.length, 2);
  win.adsbygoogle![0].params.google_ad_loaded_callback(answer("viewed"));
  assert.equal(await second, "GRANTED");
});

test("an AdSense ad that arrives too late is thrown away", async () => {
  const shown = showRewarded(ticket);
  const late = win.adsbygoogle![0];
  scripts[0].fail();
  assert.equal(await shown, "EMPTY");
  let disposed = 0;
  late.params.google_ad_loaded_callback({ show: () => assert.fail("must not show"), disposeAd: () => disposed++ });
  assert.equal(disposed, 1);
});

test("the site is claimed with a valid publisher id only", () => {
  assert.equal(adsTxt("ca-pub-1234567890123456"), "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
  assert.equal(adsenseClient(""), null);
  assert.equal(adsenseClient("ca-pub-1234567890123456"), "ca-pub-1234567890123456");
  for (const bad of ["pub-1234567890123456", "ca-pub-1234567890123456/1", "ca-pub-x"]) assert.throws(() => adsenseClient(bad));
});
