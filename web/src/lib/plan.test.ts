import { test } from "node:test";
import assert from "node:assert/strict";
import { planSummary, type PlanDay } from "./plan.ts";

const day = (n: number, over: Partial<PlanDay>): PlanDay => ({ day: n, kind: "DO", label: "x", text: "try", state: "DONE", feeling: null, note: null, doneOn: "2026-12-24", ...over });

test("the summary counts done and skipped days and lists what felt easy or hard", () => {
  const s = planSummary([
    day(1, { kind: "OBSERVE", text: null, feeling: "EASIER", note: "a" }), day(2, { feeling: "EASIER" }), day(3, { state: "SKIPPED" }),
    day(4, { feeling: "HARDER", note: "b" }), day(5, { state: null, doneOn: null }), day(6, { feeling: "SAME" }),
  ]);
  assert.equal(s.done, 4);
  assert.equal(s.skipped, 1);
  // 没有具体做法的一天不会被说成“轻松的做法”
  assert.deepEqual(s.easier.map((d) => d.day), [2]);
  assert.deepEqual(s.harder.map((d) => d.day), [4]);
  assert.deepEqual(s.notes.map((d) => d.day), [1, 4]);
});
