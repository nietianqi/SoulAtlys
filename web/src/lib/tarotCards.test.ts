import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { spreadText } from "../content/spreads/text.ts";
import { text as en } from "../content/tarot/en.ts";
import { text as ja } from "../content/tarot/ja.ts";
import { text as ko } from "../content/tarot/ko.ts";
import { text as zh } from "../content/tarot/zh-Hans.ts";
import { locales } from "../i18n/config.ts";
import { tarotCards } from "../i18n/tarotCards.ts";
import { CARD_CODES, cardPath, related, spreadGuide, SPREADS, suitOf } from "./tarotCards.ts";

const texts = { "zh-Hans": zh, ja, en, ko };
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const server = "../../../server/src/main";
/** 搜索结果按宽度截断：中日韩文字算 2，其他算 1 */
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);

test("网页里的牌、牌阵和工具页的对照表与后端一致；不一致时跑一次 pnpm sync", () => {
  for (const locale of locales) for (const name of ["tarot", "spreads", "lenormand", "lots", "match", "numerology"]) {
    const [web, api] = [read(`../content/shared/${locale}/${name}.json`), read(`${server}/resources/content/${locale}/${name}.json`)];
    assert.deepEqual(JSON.parse(web), JSON.parse(api), `${locale} ${name}`);
  }
});

test("78 张牌的网址和后端的编号、顺序一样，每张都有牌图和四种语言的正文", () => {
  assert.equal(new Set(CARD_CODES).size, 78);
  for (const locale of locales) {
    const deck: { code: string; number: number }[] = JSON.parse(read(`../content/shared/${locale}/tarot.json`));
    assert.deepEqual(deck.map((c) => c.code), CARD_CODES, locale);
    assert.deepEqual(deck.map((c) => c.number), CARD_CODES.map((_, i) => i), locale);
    assert.deepEqual(Object.keys(texts[locale]), CARD_CODES, locale);
    for (const [code, parts] of Object.entries(texts[locale])) assert.ok(parts.length === 5 && parts.every((p) => p.trim()), `${locale} ${code}`);
  }
  CARD_CODES.forEach((_, i) => assert.ok(existsSync(new URL(`../../public/deck/${i}.svg`, import.meta.url)), String(i)));
  assert.deepEqual([0, 21, 22, 35, 36, 50, 64, 77].map(suitOf), [0, 0, 1, 1, 2, 3, 4, 4]);
});

test("牌义不预言、不吓人，也不替对方说心意", () => {
  const banned = { "zh-Hans": /注定|必定|一定会|大凶|诅咒|命中/, ja: /運命の人|必ず|呪い|不吉|絶対に/, en: /destined|doomed|curse|guaranteed|soulmate/i, ko: /운명의 (사람|상대|짝)|반드시|저주|불길|틀림없이/ };
  for (const locale of locales) {
    for (const [code, parts] of Object.entries(texts[locale])) assert.doesNotMatch(parts.join(" "), banned[locale], `${locale} ${code}`);
    for (const [code, parts] of Object.entries(spreadText[locale])) assert.doesNotMatch(parts.join(" "), banned[locale], `${locale} ${code}`);
  }
});

test("相关牌都存在、不重复、不包括自己", () => {
  for (const code of CARD_CODES) {
    const near = related(code);
    assert.equal(new Set(near).size, 3, code);
    for (const other of near) assert.ok(CARD_CODES.includes(other) && other !== code, `${code} ${other}`);
  }
  assert.deepEqual(related("cups-ace"), ["wands-ace", "swords-ace", "pentacles-ace"]);
});

test("牌阵的编号、分类和张数与后端的 Spread 一致，四种语言都有说明", () => {
  const source = [...read(`${server}/java/com/soulatlys/tarot/Spread.java`).matchAll(/^ {4}([A-Z]+)\(Group\.([A-Z]+), Period\.[A-Z]+, "([A-Z ]+)"/gm)]
    .map(([, code, group, places]) => ({ code, group, size: places.split(" ").length }));
  assert.deepEqual(SPREADS, source);
  for (const locale of locales) assert.deepEqual(Object.keys(spreadText[locale]), SPREADS.map((s) => s.code), locale);
});

test("每一页的标题和说明不重复，长短合适", () => {
  for (const locale of locales) {
    const c = tarotCards[locale];
    const gap = locale === "en" || locale === "ko" ? " " : "";
    const deck: { name: string }[] = JSON.parse(read(`../content/shared/${locale}/tarot.json`));
    const { spreads } = JSON.parse(read(`../content/shared/${locale}/spreads.json`));
    const pages = [
      ...CARD_CODES.map((code, i) => [cardPath(code), c.title.replace("{name}", deck[i].name), texts[locale][code][0] + gap + c.description]),
      ...SPREADS.map(({ code, size }) => [spreadGuide(code), c.spreadTitle.replace("{name}", spreads[code].title).replace("{n}", String(size)), spreads[code].lead + gap + c.spreadDescription]),
    ];
    assert.equal(new Set(pages.map((p) => p[1])).size, 90, locale);
    assert.equal(new Set(pages.map((p) => p[2])).size, 90, locale);
    for (const [path, title, description] of pages) {
      assert.ok(width(title) <= 66, `${locale} ${path} 标题太长：${width(title)}`);
      assert.ok(width(description) >= 90 && width(description) <= 250, `${locale} ${path} 说明长度 ${width(description)}`);
    }
  }
});
