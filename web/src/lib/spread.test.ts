import { test } from "node:test";
import assert from "node:assert/strict";
import { askedBefore, nextStart, sameQuestion, spreadPath, type PastSpread } from "./spread.ts";

const now = Date.parse("2026-12-24T03:00:00Z");
const past = (id: number, code: string, daysAgo: number, question: string | null = null): PastSpread => ({
  id, code, title: code, start: "2026-12-20", createdAt: new Date(now - daysAgo * 86400000).toISOString(), question, cards: [],
});

test("similar questions are found whatever the punctuation", () => {
  assert.equal(sameQuestion("要不要先联系他？", "要不要 先联系他"), true);
  assert.equal(sameQuestion("Should I text first?", "should i text first"), true);
  assert.equal(sameQuestion("要不要先联系他？", "最近一直在想，要不要先联系他"), true);
  assert.equal(sameQuestion("工作", "工作要不要换"), false);
  assert.equal(sameQuestion("？！", "。"), false);
});

test("a recent draw is only a reminder, and weekly or yearly spreads do not count as repeats", () => {
  const list = [past(3, "NOW", 1), past(2, "LOVE", 3, "要不要先联系他？"), past(1, "TIME", 9)];
  assert.equal(askedBefore(list, { code: "NOW", period: "DAY" }, "", now)?.past.id, 3);
  assert.deepEqual(askedBefore(list, { code: "CRUSH", period: "DAY" }, "要不要先联系他", now), { past: list[1], repeated: true });
  assert.equal(askedBefore(list, { code: "TIME", period: "DAY" }, "", now), null);
  assert.equal(askedBefore([past(4, "WEEK", 6)], { code: "WEEK", period: "WEEK" }, "", now), null);
});

test("dates and paths", () => {
  assert.equal(nextStart("2026-12-31"), "2027-01-01");
  assert.equal(nextStart("2028-02-28"), "2028-02-29");
  assert.equal(spreadPath("CELTIC"), "/tarot/spread/celtic");
});
