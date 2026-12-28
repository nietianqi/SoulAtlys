// 运行：pnpm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SCENES, TRAINING } from "../lib/training.ts";
import { caring } from "./caring.ts";
import { companion } from "./companion.ts";

/** 每句文字的位置，和里面用到的占位符 */
function outline(value: unknown, path = ""): string[] {
  if (typeof value === "string") {
    assert.notEqual(value.trim(), "", path);
    return [`${path} ${(value.match(/\{\w+\}/g) ?? []).sort().join()}`];
  }
  return Object.entries(value as object).flatMap(([k, v]) => outline(v, `${path}.${k}`)).sort();
}

test("四种语言的条目和占位符一致，没有漏写", () => {
  for (const copy of [caring, companion]) {
    for (const [locale, words] of Object.entries(copy)) assert.deepEqual(outline(words), outline(copy["zh-Hans"]), locale);
  }
});

const java = (name: string) => readFileSync(new URL(`../../../server/src/main/java/com/soulatlys/community/${name}.java`, import.meta.url), "utf8");

test("陪伴者培训的合适做法和服务端一致", () => {
  const map = /TRAINING = Map\.of\(([^)]+)\)/.exec(java("CompanionService"))![1].match(/"(\w+)"/g)!.map((s) => s.slice(1, -1));
  assert.deepEqual(Object.fromEntries(SCENES.map((_, i) => [map[i * 2], map[i * 2 + 1]])), TRAINING);
  assert.equal(map.length, SCENES.length * 2);
});

test("服务端的每个话题都有四种语言的问题", () => {
  const codes = [...java("Topics").matchAll(/new Topic\("(\w+)"/g)].map((m) => m[1]).sort();
  assert.equal(codes.length, 28);
  for (const words of Object.values(caring)) assert.deepEqual(Object.keys(words.topic.questions).sort(), codes);
});
