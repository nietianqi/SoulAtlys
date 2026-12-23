// 运行：pnpm test
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import en from "./en.ts";
import { facts } from "./facts.ts";
import ja from "./ja.ts";
import ko from "./ko.ts";
import type { Block, LegalDoc } from "./types.ts";
import zh from "./zh-Hans.ts";

const others = { ja, en, ko };
const docs = ["terms", "privacy"] as const;

/** 一块内容的形状：段落、几条列表、几行名目，以及用到的待填信息和链接 */
function shape(block: Block) {
  const texts = typeof block === "string" ? [block] : Array.isArray(block) ? block : block.rows.map((r) => r[1]);
  const kind = typeof block === "string" ? "text" : Array.isArray(block) ? "list" : "rows";
  return { kind, marks: texts.map((t) => (t.match(/\{\w+\}|\]\([^)]+\)/g) ?? []).sort()) };
}

const outline = (doc: LegalDoc) => ({
  lead: doc.lead.map(shape),
  sections: doc.sections.map((s) => ({ id: s.id, number: /^\d+\./.exec(s.title)?.[0], body: s.body.map(shape) })),
});

test("四种语言的条款和隐私政策逐段对应，待填信息和链接也一致", () => {
  for (const [name, legal] of Object.entries(others)) {
    for (const doc of docs) assert.deepEqual(outline(legal[doc]), outline(zh[doc]), `${name} ${doc}`);
  }
});

test("正文里的标记都有对应的信息，站内链接的页面都存在", () => {
  for (const doc of docs) {
    const text = JSON.stringify(zh[doc]);
    for (const [, key] of text.matchAll(/\{(\w+)\}/g)) assert.ok(key in facts, key);
    for (const [, path] of text.matchAll(/\]\((\/[^)]+)\)/g)) {
      assert.ok(existsSync(new URL(`../../app/[locale]${path}/page.tsx`, import.meta.url)), path);
    }
  }
});

test("生效日期留空，或者写成 2027-01-15 这样的日期", () => {
  assert.match(String(facts.effective), /^(\d{4}-\d{2}-\d{2})?$/);
});
