// 运行：pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { answers as en } from "../content/answers/en.ts";
import { answers as ja } from "../content/answers/ja.ts";
import { answers as ko } from "../content/answers/ko.ts";
import { answers as zh } from "../content/answers/zh-Hans.ts";
import { yearText } from "../content/spreads/year.ts";
import { locales } from "../i18n/config.ts";
import { ANSWERS, isAnswer, type Answer, type AnswerPath } from "./answers.ts";
import { PUBLIC_PAGES } from "./pages.ts";
import { CARD_CODES, yearCard } from "./tarotCards.ts";

const all = { "zh-Hans": zh, ja, en, ko };
const paths = Object.keys(ANSWERS) as AnswerPath[];
const listed = PUBLIC_PAGES.map((p) => p.path);
/** 搜索结果按宽度截断：中日韩文字算 2，其他算 1 */
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);
/** 不预言、不吓人，也不替对方说心意 */
const banned = { "zh-Hans": /注定|必定|一定会|大凶|诅咒|命中/, ja: /運命の人|必ず|呪い|不吉|絶対に/, en: /destined|doomed|curse|guaranteed|soulmate/i, ko: /운명의 (사람|상대|짝)|반드시|저주|불길|틀림없이/ };

test("整页回答的正文四种语言结构一样，标题里写的条数和清单对得上", () => {
  const shape = (a: Answer) => [a.faq.length, ...a.sections.map((s) => [!!s.body, s.list?.length, s.swap?.pairs.length, s.groups?.map(([, items]) => items.length)])];
  for (const path of paths) for (const locale of locales) {
    const page: Answer = all[locale][path];
    assert.deepEqual(shape(page), shape(zh[path]), `${locale} ${path}`);
    const { title, description } = page.search;
    assert.ok(width(title) <= 62, `${locale} ${path} 标题太长：${width(title)}`);
    assert.ok(width(description) >= 90 && width(description) <= 240, `${locale} ${path} 说明长度 ${width(description)}`);
    assert.doesNotMatch(JSON.stringify(page), banned[locale], `${locale} ${path}`);
    const { groups, ...setup } = ANSWERS[path];
    const lines = page.sections.flatMap((s) => s.groups ?? []);
    const items = lines.flatMap(([, list]) => list);
    assert.equal(lines.length, groups.length, `${locale} ${path}`);
    assert.equal(new Set(items).size, items.length, `${locale} ${path} 有重复的句子`);
    if (!("count" in setup)) continue;
    // 标题里的数字说的是可以点的句子，没有句子时说的是第一节的步骤
    assert.equal(items.length || page.sections[0].list?.length, setup.count, `${locale} ${path}`);
    assert.ok(title.includes(String(setup.count)), `${locale} ${path} 标题里没有写 ${setup.count}`);
  }
});

test("页面、上一级、接着看和分组后面的链接都在公开清单里", () => {
  for (const path of paths) {
    const { back, next, groups } = ANSWERS[path];
    for (const to of [path, back, ...next, ...groups.flatMap((g) => ("to" in g ? [g.to] : []))]) assert.ok(listed.includes(to), `${path} → ${to}`);
  }
  // 说到自杀、伤害自己的那一节后面要有求助入口
  const danger = /自杀|伤害自己|自殺|自分を傷つけ|suicide|hurt(ing)? yourself|자살|나를 해치/;
  for (const locale of locales) for (const path of paths) {
    const setup = ANSWERS[path];
    const said = all[locale][path].sections.flatMap((s, i) => (danger.test(s.body ?? "") ? [i] : []));
    assert.deepEqual(said, "help" in setup ? [setup.help] : [], `${locale} ${path}`);
  }
  assert.equal(isAnswer("/comfort"), true);
  assert.equal(isAnswer("/toString"), false);
});

test("年度牌是把年份的数字加起来，超过 21 再加一次", () => {
  assert.deepEqual([2026, 2027, 2028, 1999].map(yearCard), [10, 11, 12, 10]);
  assert.equal(CARD_CODES[yearCard(2027)], "justice");
  for (let year = 2000; year < 2100; year++) assert.ok(yearCard(year) >= 0 && yearCard(year) <= 21);
  for (const locale of locales) {
    const { title, description, card, about, steps } = yearText[locale];
    // 牌阵从抽牌那个月起算，标题和说明里不能写成某一年
    assert.ok(width(title) <= 62 && !/\{year\}|20\d\d/.test(title + description), locale);
    const length = width(description);
    assert.ok(length >= 90 && length <= 240, `${locale} ${length}`);
    assert.ok(card.includes("{card}") && ["{sum}", "{n}", "{card}", "{words}"].every((k) => about.includes(k)), locale);
    assert.equal(steps.length, 5);
    assert.doesNotMatch(JSON.stringify(yearText[locale]), banned[locale]);
  }
});
