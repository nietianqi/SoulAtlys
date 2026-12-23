import assert from "node:assert/strict";
import { test } from "node:test";
import { trend } from "./trend.ts";
import type { QuizHistory } from "./types";

const at = (day: number) => `2026-12-${String(day).padStart(2, "0")}T03:00:00Z`;
const now = Date.parse("2026-12-24T03:00:00Z");
const row = (id: number, createdAt: string, a: number, b: number, comparable = true) =>
  ({ id, createdAt, version: "v1", comparable, counts: [{ key: "B", label: "乙", count: b * 6, score: b }, { key: "A", label: "甲", count: a * 6, score: a }] });

test("只画题目相同的几次，从早到晚，按时间范围取", () => {
  const h = { kind: "SCALE", comparison: null, attempts: [row(4, at(20), 4, 2), row(3, at(10), 3, 2.5), row(2, at(5), 1, 1, false), row(1, "2026-10-01T03:00:00Z", 2, 3)] } as unknown as QuizHistory;
  const all = trend(h, 0, now);
  assert.deepEqual(all.dates, ["2026-10-01T03:00:00Z", at(10), at(20)]);
  assert.deepEqual(all.lines.find((l) => l.key === "A")?.values, [2, 3, 4]);
  assert.deepEqual([all.min, all.max], [1, 5]);
  assert.deepEqual(trend(h, 30, now).dates, [at(10), at(20)]);
  assert.deepEqual(trend(h, 30, now + 90 * 86400000).lines, []);
});

test("情境测评按次数，最多是题数", () => {
  const counts = [{ key: "A", label: "甲", count: 10, score: null }, { key: "B", label: "乙", count: 6, score: null }];
  const h = { kind: "CHOICE", comparison: null, attempts: [{ id: 1, createdAt: at(20), version: "v3", comparable: true, counts }] } as unknown as QuizHistory;
  const t = trend(h, 0, now);
  assert.deepEqual([t.min, t.max], [0, 16]);
  assert.deepEqual(t.lines.map((l) => l.values), [[10], [6]]);
});
