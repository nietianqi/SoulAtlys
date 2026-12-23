// 运行：pnpm test（node --test，Node 22.18+ 可以直接运行 TypeScript）
import assert from "node:assert/strict";
import { monthCells, shiftMonth } from "./records.ts";
import { test } from "node:test";
import { notes } from "../i18n/notes.ts";
import { stars } from "../i18n/stars.ts";
import { forecastChoice, aspect, lesson, rollAstro, selectedShare, charCount, hitsCrisis, isValidBirthday, isValidMonthDay, lifePathNumber, lifePathSteps, randomIndex, signFor, displayWidth, fitFontSize, isSameName } from "./divination.ts";

test("生命灵数按 PRD T04-8 计算，中途得到 11、22、33 时保留", () => {
  assert.equal(lifePathNumber(1992, 8, 14), 7);
  assert.equal(lifePathNumber(1978, 1, 3), 11);
  assert.equal(lifePathNumber(1999, 9, 9), 1); // 46 → 10 → 1
  assert.equal(lifePathNumber(2000, 1, 1), 4);
  assert.equal(lifePathNumber(1960, 1, 5), 22); // 第一次相加就是 22，保留
  assert.equal(lifePathNumber(1960, 6, 29), 33); // 第一次相加就是 33，保留
  assert.deepEqual(lifePathSteps(1992, 8, 14), [
    { digits: "19920814", sum: 34 },
    { digits: "34", sum: 7 },
  ]);
});

test("生日日期检查：不存在的日期和未来的日期都不行", () => {
  const today = new Date(Date.UTC(2026, 11, 18, 3));
  assert.equal(isValidBirthday(1992, 8, 14, today), true);
  assert.equal(isValidBirthday(2023, 2, 29, today), false);
  assert.equal(isValidBirthday(2024, 2, 29, today), true);
  assert.equal(isValidBirthday(1992, 13, 1, today), false);
  assert.equal(isValidBirthday(1992, 4, 31, today), false);
  assert.equal(isValidBirthday(1899, 12, 31, today), false);
  assert.equal(isValidBirthday(2026, 12, 18, today), true);
  assert.equal(isValidBirthday(2026, 12, 19, today), false);
  assert.equal(isValidMonthDay(2, 29), true);
  assert.equal(isValidMonthDay(2, 30), false);
});

const signs = [
  { code: "ARIES", from: "03-21", to: "04-19" },
  { code: "CAPRICORN", from: "12-22", to: "01-19" },
  { code: "AQUARIUS", from: "01-20", to: "02-18" },
  { code: "PISCES", from: "02-19", to: "03-20" },
];

test("星座按固定日期表对应，摩羯座跨年", () => {
  assert.equal(signFor(3, 21, signs), "ARIES");
  assert.equal(signFor(4, 19, signs), "ARIES");
  assert.equal(signFor(12, 22, signs), "CAPRICORN");
  assert.equal(signFor(1, 19, signs), "CAPRICORN");
  assert.equal(signFor(1, 20, signs), "AQUARIUS");
  assert.equal(signFor(2, 29, signs), "PISCES");
});

test("危机词不区分大小写，包含即命中", () => {
  const terms = ["不想活", "kill myself", "死にたい"];
  assert.equal(hitsCrisis("去吃火锅", terms), false);
  assert.equal(hitsCrisis("I want to KILL MYSELF", terms), true);
  assert.equal(hitsCrisis("もう死にたい", terms), true);
  assert.equal(hitsCrisis("真的不想活了", terms), true);
});

test("按字计算长度，随机数在范围内", () => {
  assert.equal(charCount("火锅"), 2);
  assert.equal(charCount("🍜ラーメン"), 5);
  for (let i = 0; i < 1000; i++) {
    const n = randomIndex(6);
    assert.ok(n >= 0 && n < 6);
  }
});

test("长牌名缩小字号，英文名相同时不重复", () => {
  assert.equal(displayWidth("愚者"), 2);
  assert.equal(displayWidth("운명의 수레바퀴"), 7.55);
  assert.equal(fitFontSize("愚者", 330, 40, 24, 0.12), 40);
  // 英文长牌名要缩到一行放得下
  const size = fitFontSize("The High Priestess", 330, 40, 24, 0.12);
  assert.ok(size < 40 && size >= 24);
  assert.ok(size * (displayWidth("The High Priestess") + 0.12 * 18) <= 330);
  assert.equal(fitFontSize("Crossroads", 124, 22, 11, 0.15), 17);
  assert.equal(fitFontSize("", 124, 22, 11), 22);
  assert.equal(isSameName("Rider", "rider "), true);
  assert.equal(isSameName("騎士", "Rider"), false);
});

test("三骰独立，允许同点，首尾均可取", () => {
  const draws = [0, 11, 11];
  assert.deepEqual(rollAstro(n => { assert.equal(n, 12); return draws.shift()!; }), [0, 11, 11]);
});
test("认牌不限题数：整副牌各出一次，每题三个不同选项且仅有一个正确答案", () => {
  const cards = ["a","b","c","a","d"].map(keyword => ({ keyword }));
  for (const pick of [() => 0, (n: number) => n - 1, randomIndex]) {
    const round = lesson(cards, pick);
    assert.deepEqual(round.map(q => q.index).sort(), [0, 1, 2, 3, 4]);
    for (const q of round) {
      assert.equal(new Set(q.choices).size, 3);
      assert.ok(q.choices.includes(cards[q.index].keyword));
    }
  }
});
test("周一起算，东京日期跨年和闰日不受设备时区影响", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(monthCells("2024-02").filter(Boolean).at(-1), "2024-02-29");
  assert.equal(monthCells("2026-02").filter(Boolean).at(-1), "2026-02-28");
  assert.equal(monthCells("2026-12")[1], "2026-12-01");
});

test("仅匹配的主动分享入口加载临时卡片，骰子、普通发帖、树洞和编辑不沿用旧卡", () => {
  const last = { kind: "QUIZ", attemptId: 21 };
  for (const q of ["", "attach=TAROT", "kind=HOLE&attach=QUIZ", "edit=3&attach=QUIZ"]) {
    assert.equal(selectedShare(new URLSearchParams(q), last), null);
  }
  assert.equal(selectedShare(new URLSearchParams("attach=QUIZ"), last), last);
  assert.equal(selectedShare(new URLSearchParams("attach=TAROT"), { kind: "TAROT" })?.kind, "TAROT");
});

test("黄经跨零、容许度边界与无效输入",()=>{
  assert.deepEqual(aspect(358,2),{index:0,angle:4});
  assert.equal(aspect(0,66)?.index,1);
  assert.equal(aspect(0,66.1),null);
  assert.equal(aspect(20,200)?.index,4);
  for(const n of [-1,NaN,360]) assert.equal(aspect(n,0),null);
});

test("星座运势优先使用详情页选择，其次是本标签页最近选择，只接受已开放的星座", () => {
  const signs = [{code:"aries"}, {code:"taurus"}, {code:"leo"}];
  assert.equal(forecastChoice(signs,"taurus","leo"),"taurus");
  assert.equal(forecastChoice(signs,null,"leo"),"leo");
  assert.equal(forecastChoice(signs,"invalid","leo"),"leo");
  assert.equal(forecastChoice(signs,"invalid","bad"),"aries");
  assert.equal(forecastChoice([],null,"leo"),undefined);
});

test("四种语言的牌组说明和占星骰子说明齐全，并和骰面一一对应", () => {
  for (const locale of ["zh-Hans", "ja", "en", "ko"] as const) {
    const n = notes[locale];
    assert.equal(n.suits.length, 5);
    assert.equal(n.houses.length, 12);
    stars[locale].bodies.forEach((name, i) => assert.ok(n.bodies[i].includes(name), `${locale} ${name}`));
    stars[locale].signs.forEach((name, i) => assert.ok(n.signs[i].includes(name), `${locale} ${name}`));
    n.houses.forEach((text, i) => assert.match(text, new RegExp(`(^|\\D)${i + 1}(\\D|$)`)));
    for (const list of Object.values(n)) for (const text of list) assert.ok(text.trim());
  }
});
