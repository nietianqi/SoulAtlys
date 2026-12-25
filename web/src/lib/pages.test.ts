// 运行：pnpm test
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { locales } from "../i18n/config.ts";
import { draft } from "../i18n/legal/facts.ts";
import { seo, SEO_PATHS } from "../i18n/seo.ts";
import { isLoveTopic } from "./love.ts";
import { DIRECTORY, isPublished, PUBLIC_PAGES, publishedLocales, OPENED, trail } from "./pages.ts";
import { QUIZ_SLUGS } from "./quizSlugs.ts";

const paths = PUBLIC_PAGES.map((p) => p.path);

test("清单里的页面都存在，没有重复，上一级也在清单里", () => {
  assert.equal(new Set(paths).size, paths.length);
  for (const { path, parent } of PUBLIC_PAGES) {
    const folder = isLoveTopic(path.slice("/love/".length)) ? "/love/[topic]"
      : path.startsWith("/zodiac/") ? "/zodiac/[sign]"
      : path.startsWith("/japan/") ? "/japan/[slug]"
      : path.startsWith("/tarot/cards/") ? "/tarot/cards/[code]"
      : path.startsWith("/tarot/spreads/") ? "/tarot/spreads/[code]"
      : path === "" || path === "/explore" ? `/(tabs)${path}` : path;
    assert.ok(existsSync(new URL(`../app/[locale]${folder}/page.tsx`, import.meta.url)), path);
    if (parent) assert.ok(paths.includes(parent), parent);
  }
  assert.deepEqual(trail("/love/breakup"), ["/explore", "/love", "/love/breakup"]);
  assert.deepEqual(trail("/zodiac/aries"), ["/explore", "/zodiac", "/zodiac/aries"]);
  assert.deepEqual(trail(""), []);
});

test("每个公开页面都能从知识库走到", () => {
  const listed = DIRECTORY.flatMap((g) => g.paths);
  assert.equal(new Set(listed).size, listed.length);
  for (const path of listed) assert.ok(paths.includes(path), path);
  for (const { path, parent } of PUBLIC_PAGES) {
    if (!["", "/explore", "/library"].includes(path)) assert.ok(listed.includes(path) || listed.includes(parent ?? ""), path);
  }
});

test("个人内容、需要登录的页面和带编号的页面不能进公开清单", () => {
  const personal = /^\/(ask|bookings|community|growth|journal|login|me|my-growth|notifications|ops|password|plan|portrait|privacy|reader|recap|talk|unlock|work)(\/|$)|^\/(quiz\/.+|pair)\/.+|\/(result|history|calendar|take|report|invite)(\/|$)|[[\]?#]/;
  for (const path of paths) assert.doesNotMatch(path, personal);
  assert.deepEqual(publishedLocales("/journal"), []);
  assert.equal(isPublished("/pair/take", "ja"), false);
});

test("构建时准备的测评和后端的测评一致", () => {
  const quizzes: { slug: string }[] = JSON.parse(readFileSync(new URL("../../../server/src/main/resources/content/ja/quizzes.json", import.meta.url), "utf8"));
  assert.deepEqual([...QUIZ_SLUGS], quizzes.map((q) => q.slug));
});

test("双人测评和其他测评一样，不能只凭清单就收录", () => {
  assert.equal(PUBLIC_PAGES.find((p) => p.path === "/pair")?.review, "pair");
  assert.deepEqual(publishedLocales("/pair"), []);
});

test("天象和星座页四种语言都收录，牌页和牌阵收录中文和日语，在日生活的文章收录日语，另外先放开一批英语和韩语", () => {
  for (const path of ["/sky", "/sky/moon-phases", "/sky/retrograde"]) assert.deepEqual(publishedLocales(path), [...locales], path);
  const waiting = paths.filter((p) => !OPENED[p]);
  for (const path of paths.filter((p) => p.startsWith("/zodiac/"))) assert.deepEqual(publishedLocales(path), [...locales], path);
  for (const path of waiting.filter((p) => p.startsWith("/tarot/cards/"))) assert.deepEqual(publishedLocales(path), ["zh-Hans", "ja"], path);
  assert.deepEqual(publishedLocales("/tarot/cards/lovers"), [...locales]);
  assert.deepEqual(publishedLocales("/japan/make-friends"), ["ja", "en", "ko"]);
  assert.equal(Object.keys(OPENED).length, 25);
  // 牌阵页跟着会员功能一起开放，测试时没有开，只看清单里写的语言
  for (const page of PUBLIC_PAGES.filter((p) => p.path.startsWith("/tarot/spreads/") && !OPENED[p.path])) assert.deepEqual(page.locales, ["zh-Hans", "ja"], page.path);
  for (const path of waiting.filter((p) => p.startsWith("/japan/"))) assert.deepEqual(publishedLocales(path), ["ja"], path);
  assert.deepEqual(publishedLocales("/lenormand"), [...locales]);
  // 其他语言的名称还没定，见 pages.ts
  assert.deepEqual(publishedLocales("/answer-book"), ["zh-Hans"]);
});

test("单独先放开的页面都在清单里，写的语言确实收录了", () => {
  for (const [path, list] of Object.entries(OPENED)) {
    assert.ok(paths.includes(path), path);
    for (const locale of list) assert.ok(isPublished(path, locale), `${path} ${locale}`);
  }
});

test("条款和隐私政策还有待填内容时不收录", () => {
  for (const path of ["/terms", "/privacy-policy"]) assert.equal(isPublished(path, "ja"), !draft);
});

/** 搜索结果按宽度截断：中日韩文字算 2，其他算 1 */
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);

test("四种语言都写了标题和说明，互不重复，长短合适", () => {
  for (const locale of locales) {
    assert.deepEqual(Object.keys(seo[locale]), [...SEO_PATHS], locale);
    const all = Object.entries(seo[locale]);
    assert.equal(new Set(all.map(([, c]) => c.title)).size, all.length, locale);
    assert.equal(new Set(all.map(([, c]) => c.description)).size, all.length, locale);
    for (const [path, { title, description }] of all) {
      assert.ok(width(title) <= 62, `${locale} ${path} 标题太长：${width(title)}`);
      assert.ok(width(description) >= 90 && width(description) <= 240, `${locale} ${path} 说明长度 ${width(description)}`);
    }
  }
});
