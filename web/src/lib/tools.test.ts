// 运行：pnpm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { guides as loveEn } from "../content/love/guides/en.ts";
import { guides as loveJa } from "../content/love/guides/ja.ts";
import { guides as loveKo } from "../content/love/guides/ko.ts";
import { guides as loveZh } from "../content/love/guides/zh-Hans.ts";
import { feelings as feelEn } from "../content/tarot/feelings/en.ts";
import { feelings as feelJa } from "../content/tarot/feelings/ja.ts";
import { feelings as feelKo } from "../content/tarot/feelings/ko.ts";
import { feelings as feelZh } from "../content/tarot/feelings/zh-Hans.ts";
import { guides as en } from "../content/tools/en.ts";
import { guides as ja } from "../content/tools/ja.ts";
import { guides as ko } from "../content/tools/ko.ts";
import { chartWords } from "../content/tools/chart.ts";
import { wheelPresets } from "../content/tools/wheel.ts";
import { guides as zh } from "../content/tools/zh-Hans.ts";
import { locales } from "../i18n/config.ts";
import { ASTRO_GLYPHS, lifePathNumber } from "./divination.ts";
import { places } from "./birth.ts";
import { LOVE_TOPICS } from "./love.ts";
import { PUBLIC_PAGES } from "./pages.ts";
import { CARD_CODES } from "./tarotCards.ts";
import { NUMBER_EXAMPLES, TOOL_LINKS, type ToolPath } from "./tools.ts";

const tools = { "zh-Hans": zh, ja, en, ko };
const love = { "zh-Hans": loveZh, ja: loveJa, en: loveEn, ko: loveKo };
const feel = { "zh-Hans": feelZh, ja: feelJa, en: feelEn, ko: feelKo };
const paths = Object.keys(TOOL_LINKS) as ToolPath[];
const listed = PUBLIC_PAGES.map((p) => p.path);
/** 搜索结果按宽度截断：中日韩文字算 2，其他算 1 */
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);
/** 不预言、不吓人，也不替对方说心意 */
const banned = { "zh-Hans": /注定|必定|一定会|大凶|诅咒|命中/, ja: /運命の人|必ず|呪い|不吉|絶対に/, en: /destined|doomed|curse|guaranteed|soulmate/i, ko: /운명의 (사람|상대|짝)|반드시|저주|불길|틀림없이/ };

test("九个工具页四种语言都有说明，段落和问答的数量一样", () => {
  for (const path of paths) {
    assert.ok(listed.includes(path), path);
    for (const to of TOOL_LINKS[path]) assert.ok(listed.includes(to) && to !== path, `${path} → ${to}`);
    const shape = (g: typeof zh) => [g.pages[path].parts.length, g.pages[path].faq.length, !!g.pages[path].list];
    for (const locale of locales) {
      assert.deepEqual(shape(tools[locale]), shape(zh), `${locale} ${path}`);
      const { title, lead, parts, list, faq } = tools[locale].pages[path];
      const texts = [title, lead, ...parts.flat(), ...(list ?? []), ...faq.flat()];
      assert.ok(texts.every((s) => s.trim()), `${locale} ${path}`);
      assert.doesNotMatch(texts.join(" "), banned[locale], `${locale} ${path}`);
    }
  }
});

test("出了结果以后说明还在，只是收起来", () => {
  const files = ["tarot/daily/DailyDraw", "lot/Lot", "numerology/Numerology", "match/Match", "chart/Chart", "wheel/FortuneWheel", "astro-dice/AstroDice", "lenormand/Lenormand", "answer-book/AnswerBook"];
  assert.equal(files.length, paths.length);
  for (const file of files) {
    const code = readFileSync(new URL(`../app/[locale]/${file}.tsx`, import.meta.url), "utf8");
    assert.match(code, /<Folded value=\{[^}]+\}>\{children\}<\/Folded>/, file);
    assert.doesNotMatch(code, /&&\s*children/, file);
  }
});

test("生命灵数的两个例子和正文写的结果一致", () => {
  assert.deepEqual(NUMBER_EXAMPLES.map(([y, m, d]) => lifePathNumber(y, m, d)), [7, 11]);
  for (const locale of locales) assert.match(tools[locale].pages["/numerology"].parts[0][1], /1992.*\{a\}.*7.*1978.*\{b\}.*11/, locale);
});

test("转盘的现成选项能直接转：每组 2 到 6 个，不重复，在盘面上写得下", () => {
  for (const locale of locales) {
    const { sets } = wheelPresets[locale];
    assert.equal(sets.length, 4, locale);
    for (const [name, options] of sets) {
      assert.ok(options.length >= 2 && options.length <= 6 && new Set(options).size === options.length, `${locale} ${name}`);
      for (const option of options) assert.ok([...option].length <= 6, `${locale} ${option}`);
    }
  }
});

test("星盘的出生地四种语言都有名字，顺序和坐标一样", () => {
  for (const locale of locales) {
    assert.equal(chartWords[locale].cities.length, places.length, locale);
    assert.equal(new Set(chartWords[locale].cities).size, places.length, locale);
  }
  assert.deepEqual(chartWords.en.cities, places.map(([name]) => name));
});

test("占星骰子的符号各有 12 个", () => {
  assert.deepEqual(ASTRO_GLYPHS.map((s) => [...s].length), [12, 12]);
});

test("十个恋爱专题的开头四种语言结构一样，标题里写的数量和清单对得上", () => {
  const numbered = { single: 6, crush: 4, almost: 5, dating: 5, silence: 5, again: 8, distance: 6, boundaries: 8 } as const;
  const titles = new Set<string>();
  for (const topic of LOVE_TOPICS) for (const locale of locales) {
    const g = love[locale].topics[topic];
    const shape = (x: typeof g) => x.sections.map(([, body]) => (typeof body === "string" ? 0 : body.length));
    assert.deepEqual(shape(g), shape(loveZh.topics[topic]), `${locale} ${topic}`);
    assert.ok(width(g.search.title) <= 62, `${locale} ${topic} 标题太长：${width(g.search.title)}`);
    assert.ok(width(g.search.description) >= 90 && width(g.search.description) <= 240, `${locale} ${topic} 说明长度 ${width(g.search.description)}`);
    assert.doesNotMatch(JSON.stringify(g), banned[locale], `${locale} ${topic}`);
    if (topic in numbered) assert.ok(shape(g).includes(numbered[topic as keyof typeof numbered]), topic);
    titles.add(g.search.title);
  }
  for (const locale of locales) assert.deepEqual(Object.keys(love[locale].topics), [...LOVE_TOPICS], locale);
  assert.equal(titles.size, 40);
});

test("78 张牌都写了可以观察什么、可以怎么问，不重复，也不断言对方的心意", () => {
  const sure = { "zh-Hans": /对方(很|其实|心里)?(喜欢|爱)你/, ja: /(あなたのことが|あなたを)(好き|愛して)/, en: /they (love|like|miss) you/i, ko: /당신을 (좋아|사랑)/ };
  for (const locale of locales) {
    assert.deepEqual(Object.keys(feel[locale]), CARD_CODES, locale);
    const all = Object.entries(feel[locale]);
    for (const i of [0, 1]) assert.equal(new Set(all.map(([, t]) => t[i])).size, 78, `${locale} ${i}`);
    for (const [code, t] of all) {
      assert.ok(t.length === 2 && t.every((s) => s.trim()), `${locale} ${code}`);
      assert.doesNotMatch(t.join(" "), banned[locale], `${locale} ${code}`);
      assert.doesNotMatch(t.join(" "), sure[locale], `${locale} ${code}`);
    }
  }
});
