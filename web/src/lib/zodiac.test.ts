// 运行：pnpm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { skyTexts } from "../content/sky/index.ts";
import { signTexts } from "../content/zodiac/index.ts";
import { locales } from "../i18n/config.ts";
import { skyCopy } from "../i18n/sky.ts";
import { stars } from "../i18n/stars.ts";
import { dateRange, zodiacCopy } from "../i18n/zodiac.ts";
import { signList } from "./signs.ts";
import { RULERS, SIGN_GLYPHS, SIGN_SLUGS, signDates, signIndex, signOfDay } from "./zodiac.ts";

type Row = { code: string; glyph: string; name: string; ruler: string; from: string; to: string };
const server = (locale: string): Row[] => JSON.parse(readFileSync(new URL(`../../../server/src/main/resources/content/${locale}/zodiac.json`, import.meta.url), "utf8"));
const mmdd = (ms: number) => new Date(ms).toISOString().slice(5, 10);

test("星座的符号、日期、名称和守护星与服务端一致", () => {
  for (const locale of locales) {
    server(locale).forEach((s, i) => {
      const { from, to } = signDates(i);
      assert.deepEqual([s.code.toLowerCase(), `${s.glyph}\uFE0E`, s.name, s.ruler, s.from, s.to], [SIGN_SLUGS[i], SIGN_GLYPHS[i], stars[locale].signs[i], stars[locale].bodies[RULERS[i]], mmdd(from), mmdd(to)], `${locale} ${s.code}`);
    });
    assert.deepEqual(signList(locale), server(locale).map((s) => ({ code: s.code, name: s.name, glyph: `${s.glyph}\uFE0E` })), locale);
  }
  assert.equal(signIndex("aries"), 0);
  assert.equal(signIndex("ARIES"), -1);
  assert.equal(dateRange(9, "ja"), "12月22日〜1月19日");
});

test("一年里每一天都对得上固定日期表，摩羯座跨年", () => {
  const table = server("ja");
  for (let at = Date.UTC(2000, 0, 1); at < Date.UTC(2001, 0, 1); at += 86_400_000) {
    const day = mmdd(at);
    const expected = table.findIndex((s) => (s.from > s.to ? day >= s.from || day <= s.to : day >= s.from && day <= s.to));
    assert.equal(signOfDay(Number(day.slice(0, 2)), Number(day.slice(3))), expected, day);
  }
});

/** 这几页不写吓人的话，也不给投资建议 */
const NEVER = /投资|股票|买房|稳赚|注定|厄运|灾|投資|株式|儲か|必ず|破滅|不幸|운명|투자|주식|반드시|불행|invest|stocks|destined|doom|guarantee/i;

test("星座和天象的正文四种语言都写全了，没有重复、吓人或投资的说法", () => {
  const seen = new Set<string>();
  for (const locale of locales) {
    assert.equal(signTexts[locale].length, 12);
    assert.equal(skyTexts[locale].moonIn.length, 12);
    assert.equal(skyTexts[locale].houses.length, 12);
    for (const text of [...signTexts[locale].flatMap((s) => Object.values(s)), ...skyTexts[locale].moonIn, ...skyTexts[locale].houses.flatMap((h) => Object.values(h))]) {
      assert.ok(text.trim() === text && text.length > 1);
      assert.doesNotMatch(text, NEVER);
      assert.ok(!seen.has(`${locale}${text}`), text);
      seen.add(`${locale}${text}`);
    }
    // 日语页要够长，搜索的人才看得到完整的回答
    if (locale === "ja") for (const s of signTexts.ja) assert.ok(Object.values(s).join("").length >= 550);
  }
});

const holes = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort().join();

test("界面文字的占位符四种语言一致", () => {
  for (const copy of [skyCopy, zodiacCopy]) {
    const flat = (locale: (typeof locales)[number]) => JSON.stringify(copy[locale], (_, v: unknown) => (typeof v === "string" ? holes(v) : v));
    for (const locale of locales) {
      const [mine, base] = [flat(locale), flat("ja")].map((s) => JSON.parse(s) as Record<string, unknown>);
      // 标题里的 {sign} 有的语言要写、有的不用写，只查带时间、地点和数字的
      for (const key of Object.keys(base)) assert.equal(JSON.stringify(mine[key]).replaceAll("{sign}", ""), JSON.stringify(base[key]).replaceAll("{sign}", ""), `${locale} ${key}`);
    }
  }
});

const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);

test("搜索结果里的标题和说明长短合适", () => {
  for (const locale of locales) {
    const pages = [skyCopy[locale].today, skyCopy[locale].phases, skyCopy[locale].retro, ...stars[locale].signs.map((name, i) => ({
      title: zodiacCopy[locale].title.replace("{sign}", name).replace("{range}", dateRange(i, locale)),
      description: zodiacCopy[locale].description.replaceAll("{sign}", name),
    }))];
    for (const { title, description } of pages) {
      assert.ok(width(title) <= 64, `${title} ${width(title)}`);
      assert.ok(width(description) >= 90 && width(description) <= 240, `${description} ${width(description)}`);
    }
  }
});
