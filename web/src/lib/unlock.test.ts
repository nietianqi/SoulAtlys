import { test } from "node:test";
import assert from "node:assert/strict";
import { unlock } from "../i18n/unlock.ts";
import { canClaimAgain, isUnlockOrder, itemPath, offerPath, payStep, unlockError } from "./unlock.ts";

test("only Stripe checkout or our own pages can follow a payment", () => {
  assert.deepEqual(payStep("https://checkout.stripe.com/c/pay/cs_1"), { external: true, to: "https://checkout.stripe.com/c/pay/cs_1" });
  assert.deepEqual(payStep("/talk/pay/sandbox?order=U1"), { external: false, to: "/talk/pay/sandbox?order=U1" });
  assert.deepEqual(payStep("/unlock?order=U1"), { external: false, to: "/unlock?order=U1" });
  for (const bad of ["https://checkout.stripe.com.evil.test/", "javascript:alert(1)", "//evil.test/unlock?x", "/me", "http://checkout.stripe.com/"]) {
    assert.equal(payStep(bad), null);
  }
});

test("each item leads to the page where it is used", () => {
  assert.equal(itemPath("REPORT", "big-five"), "/quiz/big-five/report");
  assert.equal(itemPath("REPORT", ""), "/explore");
  assert.equal(itemPath("SPREAD", ""), "/tarot/spread");
  assert.equal(offerPath("REPORT", "big-five"), "/unlocks?item=REPORT&target=big-five");
  assert.equal(offerPath("SPREAD"), "/unlocks?item=SPREAD");
  assert.equal(isUnlockOrder("U20261223"), true);
  assert.equal(isUnlockOrder("P20261223"), false);
  assert.equal(isUnlockOrder(null), false);
});

test("a finished ad can be claimed again only when the answer was lost or came too early", () => {
  assert.equal(canClaimAgain(new TypeError("Failed to fetch")), true);
  assert.equal(canClaimAgain({ status: 502, code: "UNKNOWN" }), true);
  assert.equal(canClaimAgain({ status: 409, code: "AD_TOO_SOON" }), true);
  assert.equal(canClaimAgain({ status: 409, code: "AD_REPLACED" }), false);
  assert.equal(unlockError(unlock.en, "fallback", { code: "AD_LIMIT" }), unlock.en.errors.AD_LIMIT);
  assert.equal(unlockError(unlock.en, "fallback", null), "fallback");
});

test("every language has the same texts with the same placeholders", () => {
  const flat = (x: unknown, at = ""): [string, string][] => typeof x === "string" ? [[at, (x.match(/\{\w+\}/g) ?? []).sort().join()]]
    : Object.entries(x as object).flatMap(([k, v]) => flat(v, `${at}.${k}`));
  const zh = Object.fromEntries(flat(unlock["zh-Hans"]));
  for (const copy of Object.values(unlock)) assert.deepEqual(Object.fromEntries(flat(copy)), zh);
});
