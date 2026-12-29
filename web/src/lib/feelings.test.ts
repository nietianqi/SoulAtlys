// 运行：pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { page as enPage } from "../content/feelings/page/en.ts";
import { page as jaPage } from "../content/feelings/page/ja.ts";
import { page as koPage } from "../content/feelings/page/ko.ts";
import { page as zhPage } from "../content/feelings/page/zh-Hans.ts";
import { words as en } from "../content/feelings/words/en.ts";
import { words as ja } from "../content/feelings/words/ja.ts";
import { words as ko } from "../content/feelings/words/ko.ts";
import { words as zh } from "../content/feelings/words/zh-Hans.ts";
import { locales } from "../i18n/config.ts";
import { pause } from "../i18n/pause.ts";
import { addWord, FAMILIES, familyOf, FEELINGS_NEXT, FEELINGS_SOURCES, isHeavy, MAX_PICKS, NEXT, PER_FAMILY, toggle, WORD_COUNT, type FeelingsPage } from "./feelings.ts";
import { PUBLIC_PAGES } from "./pages.ts";
import { SOURCES } from "./practice.ts";

const words = { "zh-Hans": zh, ja, en, ko };
const pages: Record<(typeof locales)[number], FeelingsPage> = { "zh-Hans": zhPage, ja: jaPage, en: enPage, ko: koPage };
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);
/** 不保证效果，也不下诊断 */
const banned = { "zh-Hans": /一定会|必定|治愈|根治/, ja: /必ず|絶対に|治ります/, en: /guaranteed|\bcures?\b|always works/i, ko: /반드시|완치|틀림없이/ };

test("每种语言 9 类、每类 10 个词，词不重复，每个词都有解释", () => {
  for (const l of locales) {
    assert.deepEqual(Object.keys(words[l]), [...FAMILIES], l);
    const list = FAMILIES.flatMap((f) => words[l][f].words);
    for (const f of FAMILIES) assert.equal(words[l][f].words.length, PER_FAMILY, `${l} ${f}`);
    assert.equal(new Set(list.map(([w]) => w)).size, WORD_COUNT, `${l} 有重复的词`);
    assert.equal(new Set(list.map(([, m]) => m)).size, WORD_COUNT, `${l} 有重复的解释`);
    for (const [word, meaning] of list) assert.ok(word.trim() && meaning.trim() && width(meaning) <= 76, `${l} ${word} ${width(meaning)}`);
  }
});

test("页面文字四种语言结构一样，标题里的数字是真的", () => {
  const shape = (p: FeelingsPage) => [Object.keys(p.families), p.how.list.length, p.differ.pairs.length, p.elsewhere.words.length, p.parts.length, p.faq.length];
  for (const l of locales) {
    const p = pages[l];
    assert.deepEqual(shape(p), shape(zhPage), l);
    assert.ok(width(p.search.title) <= 62, `${l} 标题太长：${width(p.search.title)}`);
    const length = width(p.search.description);
    assert.ok(length >= 90 && length <= 240, `${l} 说明长度 ${length}`);
    assert.ok(p.search.title.includes(String(WORD_COUNT)), l);
    assert.ok(p.tool.hint.includes("{n}"), l);
    assert.doesNotMatch(JSON.stringify([p, words[l]]), banned[l], l);
    // “什么感觉都没有”那一段说有一个词可以选，词表里就要真的有
    assert.ok(words[l].TIRED.words.some(([w]) => p.parts[1][1].toLowerCase().includes(w)), `${l} 正文提到的词不在词表里`);
    // 常见问题里写的按钮名字，要和真的按钮一样
    assert.ok(p.faq.at(-1)![1].includes(pause[l].save), `${l} ${pause[l].save}`);
  }
});

test("“别的语言里的词”不列自己语言的词", () => {
  const own = { "zh-Hans": /[\u3040-\u30ff\uac00-\ud7af]|^[a-z]+$/, ja: /^[\u4e00-\u9fff]+$|[\uac00-\ud7af]|^[a-z]+$/, en: /[^\u0000-\u007f]/, ko: /[\u3040-\u30ff\u4e00-\u9fff]|^[a-z]+$/ };
  for (const l of locales) for (const [word] of pages[l].elsewhere.words) assert.match(word, own[l], `${l} ${word}`);
});

test("接着看的页面都公开，出处都有网址", () => {
  const listed = PUBLIC_PAGES.map((p) => p.path);
  for (const to of [...Object.values(NEXT), ...FEELINGS_NEXT]) if (to) assert.ok(listed.includes(to), to);
  for (const key of FEELINGS_SOURCES) assert.ok(SOURCES[key][1].startsWith("https://"), key);
});

test("选词：再点一下取消，选满以后不再加，“绝望”单独处理", () => {
  let picked: readonly string[] = [];
  for (const w of ["失落", "委屈", "心累", "开心"]) picked = toggle(picked, w);
  assert.deepEqual(picked, ["失落", "委屈", "心累"]);
  assert.equal(picked.length, MAX_PICKS);
  assert.deepEqual(toggle(picked, "委屈"), ["失落", "心累"]);
  assert.equal(familyOf(zh, "委屈"), "HURT");
  assert.equal(familyOf(zh, "没有这个词"), undefined);
  const hopeless = { "zh-Hans": "绝望", ja: "絶望", en: "hopeless", ko: "절망스럽다" };
  for (const l of locales) {
    assert.ok(isHeavy(words[l], hopeless[l]), l);
    assert.ok(!isHeavy(words[l], words[l].LOW.words[0][0]), l);
  }
});

test("把词接到写了一半的感受后面", () => {
  assert.equal(addWord("", "委屈", "、", 20), "委屈");
  assert.equal(addWord("  ", "委屈", "、", 20), "委屈");
  assert.equal(addWord("失落", "委屈", "、", 20), "失落、委屈");
  assert.equal(addWord("今天很累。", "委屈", "、", 20), "今天很累。委屈");
  assert.equal(addWord("今天很累\n", "委屈", "、", 20), "今天很累\n委屈");
  assert.equal(addWord("I'm tired.", "hurt", ", ", 20), "I'm tired. hurt");
  assert.equal(addWord("sad", "hurt", ", ", 20), "sad, hurt");
  // 放不下时保持原样，不截断别人写的话
  assert.equal(addWord("一二三", "委屈", "、", 5), "一二三");
});
