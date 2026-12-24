import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { articles as en } from "../content/japan/articles/en.ts";
import { articles as ja } from "../content/japan/articles/ja.ts";
import { articles as ko } from "../content/japan/articles/ko.ts";
import { articles as zh } from "../content/japan/articles/zh-Hans.ts";
import { ARTICLES, findArticle } from "./japan.ts";

const all = { ja, "zh-Hans": zh, en, ko };
/** 中日韩文字算两格 */
const width = (s: string) => [...s].reduce((n, c) => n + (/[ᄀ-ᇿ⺀-꓏가-힣豈-﫿︰-﹏＀-｠]/.test(c) ? 2 : 1), 0);

test("四种语言的文章齐全，标题和说明的长度适合搜索结果", () => {
  for (const [lang, texts] of Object.entries(all)) {
    assert.deepEqual(Object.keys(texts).sort(), ARTICLES.map((a) => a.slug).sort(), lang);
    const titles = new Set<string>();
    for (const [slug, t] of Object.entries(texts)) {
      const at = `${lang} ${slug}`;
      assert.ok(width(t.title) <= 62, `${at} 标题宽 ${width(t.title)}`);
      assert.ok(width(t.answer) >= 90 && width(t.answer) <= 240, `${at} 说明宽 ${width(t.answer)}`);
      titles.add(t.title);
      for (const s of [t.name, t.title, t.answer, t.step, ...t.notes, ...t.parts.flat()]) assert.ok(s.trim() && !/[—–]|TODO|\[/.test(s), `${at}：${s}`);
      for (const [, body] of t.parts) assert.ok(width(body) >= 120, `${at} 有一段太短`);
    }
    assert.equal(titles.size, ARTICLES.length, `${lang} 标题有重复`);
  }
});

test("文章里的链接都指向存在的文章和测评，不指向自己", () => {
  const quizzes: { slug: string }[] = JSON.parse(readFileSync(new URL("../../../server/src/main/resources/content/ja/quizzes.json", import.meta.url), "utf8"));
  for (const a of ARTICLES) {
    assert.ok(quizzes.some((q) => q.slug === a.quiz), `${a.slug} 的测评 ${a.quiz}`);
    for (const slug of a.next) assert.ok(slug !== a.slug && findArticle(slug), `${a.slug} → ${slug}`);
    assert.ok(ARTICLES.some((other) => (other.next as readonly string[]).includes(a.slug)), `没有文章链到 ${a.slug}`);
  }
  assert.ok(existsSync(new URL("../app/[locale]/japan/[slug]/page.tsx", import.meta.url)));
  assert.equal(findArticle("no-such"), undefined);
});

test("文章不写电话号码，急救电话除外", () => {
  for (const texts of Object.values(all)) for (const [slug, t] of Object.entries(texts)) {
    const text = JSON.stringify(t);
    assert.doesNotMatch(text, /\d{2,4}-\d{2,4}/, slug);
    for (const [n] of text.matchAll(/\d{3,}/g)) assert.equal(n, "119", slug);
  }
});
