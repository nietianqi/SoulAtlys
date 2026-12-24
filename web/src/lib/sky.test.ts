// 运行：pnpm test。对照值来自 NASA JPL Horizons（地心视黄经，当天的春分点，UTC）
import assert from "node:assert/strict";
import { test } from "node:test";
import { litPath, litPercent, phaseIndex } from "./moon.ts";
import { DAY, focusSign, houseOf, isRetrograde, longitude, moonAngle, moves, phases, retrogrades, signAt, sunStay, sunStayNow, weekSky, weekStart } from "./sky.ts";

const near = (actual: number, expected: string, minutes: number) =>
  assert.ok(Math.abs(actual - Date.parse(expected)) <= minutes * 60_000, `${new Date(actual).toISOString()} 和 ${expected} 差得太多`);

test("星体位置和 JPL 相差不到 0.01 度", () => {
  const jpl = {
    "2026-12-24T00:00Z": { Sun: 272.1704057, Moon: 91.2939942, Mercury: 267.2256505, Mars: 158.6181681, Jupiter: 146.8283626, Saturn: 8.085885, Pluto: 304.1218215 },
    "2027-07-01T00:00Z": { Sun: 98.9742744, Moon: 55.8883142, Mercury: 88.0323883, Mars: 172.0893649, Jupiter: 145.1281919, Saturn: 26.551642, Pluto: 306.5867624 },
  } as const;
  for (const [time, table] of Object.entries(jpl)) for (const [star, expected] of Object.entries(table)) {
    assert.ok(Math.abs(longitude(star as keyof typeof table, Date.parse(time)) - expected) < 0.01, `${time} ${star}`);
  }
});

test("新月和满月按时间排好，间隔对，满月时月亮在太阳对面的星座", () => {
  const list = phases(Date.UTC(2026, 11, 1), Date.UTC(2027, 11, 31)).filter((p) => p.phase % 2 === 0);
  const full = list.find((p) => p.at > Date.UTC(2026, 11, 20))!;
  assert.deepEqual([full.phase, full.sign], [2, 3]); // 2026 年 12 月 24 日，巨蟹座满月
  near(full.at, "2026-12-24T01:28Z", 1);
  for (const [i, p] of list.entries()) {
    if (i) assert.ok(p.at - list[i - 1].at > 13 * DAY && p.at - list[i - 1].at < 17 * DAY && p.phase !== list[i - 1].phase);
    assert.equal(p.sign, (signAt("Sun", p.at) + (p.phase ? 6 : 0)) % 12);
  }
});

test("月亮换星座：第一项是现在所在的星座，后面一个接一个，时刻前后确实变了", () => {
  const now = Date.UTC(2026, 11, 24, 3);
  const list = moves("Moon", now, now + 12 * DAY);
  assert.ok(list[0].at <= now && list[1].at > now);
  assert.equal(list[0].sign, signAt("Moon", now));
  for (const [i, m] of list.entries()) {
    assert.equal(signAt("Moon", m.at), m.sign);
    assert.equal(signAt("Moon", m.at - 2000), (m.sign + 11) % 12);
    if (i) assert.equal(m.sign, (list[i - 1].sign + 1) % 12);
  }
});

test("水星逆行的起止时间，包括查询时已经开始的", () => {
  const [first, ...rest] = retrogrades("Mercury", Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1));
  assert.equal(rest.length, 2);
  near(first.start, "2027-02-09T17:35Z", 5);
  near(first.end, "2027-03-03T12:34Z", 5);
  const [during] = retrogrades("Mercury", Date.UTC(2027, 1, 20), Date.UTC(2027, 1, 21));
  assert.ok(Math.abs(during.start - first.start) < 5000 && Math.abs(during.end - first.end) < 5000);
  assert.equal(isRetrograde("Mercury", Date.UTC(2027, 1, 20)), true);
  assert.equal(isRetrograde("Mercury", Date.UTC(2027, 2, 10)), false);
});

test("太阳经过星座的时间，摩羯座跨年", () => {
  near(sunStay(0, 2027).start, "2027-03-20T20:25Z", 2); // 春分
  near(sunStay(9, 2027).start, "2027-12-22T02:42Z", 2); // 冬至
  for (const year of [1900, 1964, 2000, 2100]) for (let sign = 0; sign < 12; sign++) {
    const { start, end } = sunStay(sign, year);
    assert.equal(new Date(start).getUTCFullYear(), year);
    assert.equal(signAt("Sun", start), sign);
    assert.equal(signAt("Sun", end), (sign + 1) % 12);
    assert.ok(end - start > 29 * DAY && end - start < 32 * DAY);
  }
  assert.equal(new Date(sunStayNow(9, Date.UTC(2027, 0, 5)).start).getUTCFullYear(), 2026);
  assert.equal(new Date(sunStayNow(9, Date.UTC(2027, 1, 5)).start).getUTCFullYear(), 2027);
  assert.equal(new Date(sunStayNow(0, Date.UTC(2026, 11, 24)).start).getUTCFullYear(), 2027);
});

test("一周从东京的星期一零点开始", () => {
  const monday = Date.parse("2026-12-21T00:00+09:00");
  for (const time of ["2026-12-21T00:00+09:00", "2026-12-24T12:00+09:00", "2026-12-27T23:59+09:00"]) assert.equal(weekStart(Date.parse(time)), monday);
  assert.equal(weekStart(Date.parse("2026-12-28T00:00+09:00")), monday + 7 * DAY);
  const week = weekSky(monday);
  assert.equal(week.lunation?.phase, 2);
  assert.equal(focusSign(week), 3);
  assert.equal(houseOf(3, 3), 0); // 巨蟹座自己的满月落在第 1 宫
  assert.equal(houseOf(9, 3), 6);
  // 一年里每一周都算得出来，新月和满月不会漏
  let found = 0;
  for (let i = 0; i < 52; i++) if (weekSky(monday + i * 7 * DAY).lunation) found++;
  assert.ok(found >= 23 && found <= 26, String(found));
});

test("月相的名称、亮度和画法", () => {
  assert.deepEqual([0, 3, 45, 90, 135, 180, 225, 270, 315, 358].map(phaseIndex), [0, 0, 1, 2, 3, 4, 5, 6, 7, 0]);
  assert.deepEqual([0, 90, 180, 270].map(litPercent), [0, 50, 100, 50]);
  assert.ok(Math.abs(moonAngle(Date.parse("2026-12-24T01:28Z")) - 180) < 0.05);
  // 变圆时先画右边（顺时针），变缺时先画左边；过了一半以后，明暗交界线鼓向另一边
  const flags = (angle: number) => [...litPath(angle, 10).matchAll(/A[\d.]+ 10 0 0 (\d)/g)].map((m) => m[1]).join("");
  assert.deepEqual([45, 135, 225, 315].map(flags), ["10", "11", "00", "01"]);
});
