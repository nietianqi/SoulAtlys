// 运行：pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { appendGoal, reflectionBody, daysBetween, defaultReminder, fromLocalInput, monthCells, monthRange, reminderOk, shiftMonth, toLocalInput, tokyoDate } from "./records.ts";

test("情绪日历按东京日期：UTC 15:00 已经是东京的第二天", () => {
  assert.equal(tokyoDate(new Date(Date.UTC(2026, 11, 18, 14, 59))), "2026-12-18");
  assert.equal(tokyoDate(new Date(Date.UTC(2026, 11, 18, 15, 0))), "2026-12-19");
});

test("默认提醒是 3 天后的同一当地时间，提醒要在现在之后、90 天以内", () => {
  const now = new Date(2026, 11, 19, 20, 7, 33, 120);
  const at = defaultReminder(now);
  assert.equal(at.getDate(), 22);
  assert.equal(at.getHours(), 20);
  assert.equal(at.getMinutes(), 7);
  assert.equal(at.getSeconds(), 0);
  assert.equal(reminderOk(at, now), true);
  assert.equal(reminderOk(now, now), false);
  assert.equal(reminderOk(new Date(now.getTime() + 91 * 86_400_000), now), false);
});

test("datetime-local 输入框按设备当地时间读写", () => {
  const d = new Date(2026, 0, 5, 9, 3);
  assert.equal(toLocalInput(d), "2026-01-05T09:03");
  assert.equal(fromLocalInput("2026-01-05T09:03")?.getTime(), d.getTime());
  assert.equal(fromLocalInput(""), null);
  assert.equal(fromLocalInput("2026-13-40T99:99"), null);
});

test("月历周一开头，前后补齐到整周", () => {
  const dec = monthCells("2026-12"); // 2026-12-01 是周二
  assert.equal(dec.length, 35);
  assert.equal(dec[0], null);
  assert.equal(dec[1], "2026-12-01");
  assert.equal(dec[31], "2026-12-31");
  const feb = monthCells("2026-02"); // 2026-02-01 是周日：前面补 6 格，加 28 天共 34 格，补到 35
  assert.equal(feb.length, 35);
  assert.equal(feb[5], null);
  assert.equal(feb[6], "2026-02-01");
});

test("月份加减和月末", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.deepEqual(monthRange("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
  assert.equal(daysBetween("2026-12-16", "2026-12-19"), 3);
});

test("五问跳题时保持题意，清除空白，行动独立保存", () => {
  const prompts = ["事实", "感受", "想法", "另一种解释", "行动"];
  assert.deepEqual(reflectionBody(["  ", "", " 想问问 ", " ", "明天确认 "], prompts),
    {fact:"", feeling:"想法\n想问问", nextStep:"明天确认"});
  assert.deepEqual(reflectionBody(["见面", "紧张", "", "可能在忙", ""], prompts),
    {fact:"见面", feeling:"感受\n紧张\n\n另一种解释\n可能在忙", nextStep:""});
});

test("会前开场句避免重复，换行计入 200 字，超长不截断", () => {
  assert.equal(appendGoal("  ", "先听我说"), "先听我说");
  assert.equal(appendGoal("先听我说", "先听我说"), null);
  assert.equal(appendGoal("文".repeat(198), "好")?.length, 200);
  assert.equal(appendGoal("文".repeat(199), "好"), null);
});
