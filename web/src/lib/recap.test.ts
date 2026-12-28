import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, moodCounts, type Recap } from "./recap.ts";

const day = (mood: number | null, practice = false) => ({ date: "2026-12-24", mood, practice });

test("每种心情各数一遍，没记的日子不算进去", () => {
  assert.deepEqual(moodCounts([day(3), day(null), day(0), day(3, true)]), [{ mood: 3, n: 2 }, { mood: 0, n: 1 }]);
  assert.deepEqual(moodCounts([day(null)]), []);
});

test("只有抽过牌也不算空白", () => {
  const none: Recap = {
    days: [day(null)], recorded: 0, practised: 0, skipped: 0, notes: 0, asked: 0, answered: 0, quizzes: [], exercises: [],
    cards: { days: 7, cards: 0, top: [], suits: {}, topics: {} }, next: "MOOD",
  };
  assert.equal(blank(none), true);
  assert.equal(blank({ ...none, cards: { ...none.cards, cards: 1 } }), false);
  assert.equal(blank({ ...none, exercises: [{ practice: "breathing", times: 1, better: 0 }] }), false);
});
