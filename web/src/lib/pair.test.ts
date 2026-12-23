import { test } from "node:test";
import assert from "node:assert/strict";
import { restorePair, startWith, type PairPart, type PairReport } from "./pair.ts";

const qs = [{ prompt: "a", options: ["1", "2", "3"] }, { prompt: "b", options: ["1", "2", "3", "4"] }];

test("a draft that no longer fits the questions starts over", () => {
  assert.deepEqual(restorePair({ answers: [2, 3], index: 2, name: "A" }, qs), { answers: [2, 3], index: 2, name: "A" });
  for (const bad of [null, { answers: [3], index: 1, name: "" }, { answers: [0], index: 2, name: "" }, { answers: [0, 0, 0], index: 0, name: "" }]) {
    assert.deepEqual(restorePair(bad, qs), { answers: [], index: 0, name: "" });
  }
});

test("the first suggestion is the part where the two differ most", () => {
  const part = (key: string, result: PairPart["result"]): PairPart => ({ key, result, name: key, mine: "", theirs: "", text: "", action: "" });
  const report = (...parts: PairPart[]) => ({ parts }) as unknown as PairReport;
  assert.equal(startWith(report(part("TALK", "HIGH"), part("SPACE", "LOW"), part("REPAIR", "DIFF"))).key, "REPAIR");
  assert.equal(startWith(report(part("TALK", "HIGH"), part("SPACE", "LOW"))).key, "SPACE");
  assert.equal(startWith(report(part("TALK", "MIX"), part("SPACE", "HIGH"))).key, "TALK");
});
