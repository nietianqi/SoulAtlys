import assert from "node:assert/strict";
import { test } from "node:test";
import { dayLabel, isDue, matterDraft } from "./matter.ts";

test("只有进行中、约好的日子到了才问后续", () => {
  assert.equal(isDue({ status: "OPEN", askOn: "2026-12-23" }, "2026-12-23"), true);
  assert.equal(isDue({ status: "OPEN", askOn: "2026-12-20" }, "2026-12-23"), true);
  assert.equal(isDue({ status: "OPEN", askOn: "2026-12-24" }, "2026-12-23"), false);
  assert.equal(isDue({ status: "OPEN", askOn: null }, "2026-12-23"), false);
  assert.equal(isDue({ status: "DONE", askOn: "2026-12-20" }, "2026-12-23"), false);
});

test("草稿字段不对就当没有，天数只认能选的", () => {
  const good = { key: "k", scene: "JOB", question: "要不要换组", askIn: 3, mail: true };
  assert.deepEqual(matterDraft(good), good);
  assert.deepEqual(matterDraft({ ...good, askIn: 99 }), { ...good, askIn: null, mail: false });
  assert.equal(matterDraft({ ...good, scene: "OTHER" }), null);
  assert.equal(matterDraft({ ...good, question: 1 }), null);
  assert.equal(matterDraft(null), null);
  assert.equal(matterDraft({ ...good, question: "长".repeat(500) })?.question.length, 200);
});

test("东京日期按界面语言显示，不受设备时区影响", () => {
  assert.equal(dayLabel("2026-12-26", "zh-Hans"), "12月26日");
  assert.equal(dayLabel("2026-12-26", "en"), "December 26");
});
