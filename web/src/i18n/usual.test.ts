// 运行：pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptedTags, landingLocale, matchLocale, preferredLanguage } from "./usual.ts";

test("第一次打开：按浏览器的语言顺序选第一个支持的", () => {
  assert.equal(landingLocale(null, "ja,en-US;q=0.9,en;q=0.8"), "ja");
  assert.equal(landingLocale(undefined, "ko-KR"), "ko");
  // 排第一的不支持就看下一个
  assert.equal(landingLocale(null, "vi-VN,vi;q=0.9,ja;q=0.8,en;q=0.7"), "ja");
  // 顺序看 q，不看写的先后
  assert.equal(landingLocale(null, "en;q=0.5, ja;q=0.9"), "ja");
});

test("简体、繁体和各地区的写法都认得", () => {
  for (const tag of ["zh", "zh-CN", "zh-TW", "zh-Hant-HK", "ZH_cn"]) assert.equal(matchLocale([tag]), "zh-Hans", tag);
  assert.equal(matchLocale(["en-GB"]), "en");
  // 只比语言本身，不比开头几个字母
  assert.equal(matchLocale(["kok-IN", "jam", "enm"]), null);
});

test("自己选过的优先于浏览器语言，坏掉的值不算", () => {
  assert.equal(landingLocale("ko", "zh-CN,zh;q=0.9"), "ko");
  assert.equal(landingLocale("../evil", "zh-CN"), "zh-Hans");
  assert.equal(landingLocale("", "ja"), "ja");
});

test("都不支持或没有写时用英文", () => {
  for (const header of [null, "", "*", "fr-FR,fr;q=0.9,de;q=0.8", "ja;q=0", ";;,q=1"]) assert.equal(landingLocale(null, header), "en", String(header));
});

test("q=0 的语言不要，格式不对的 q 不影响其他语言", () => {
  assert.deepEqual(acceptedTags("ja;q=0, en;q=0.5, ko"), ["ko", "en"]);
  assert.deepEqual(acceptedTags("ja;q=abc, ko;q=0.1"), ["ko"]);
});

test("内嵌浏览器回退到单项语言，忽略损坏的标签和无效权重", () => {
  assert.equal(preferredLanguage([], "ja-JP"), "ja");
  assert.equal(preferredLanguage(undefined, "zh-Hant"), "zh-Hans");
  assert.equal(preferredLanguage(["ko-KR", "ja"], "en"), "ko");
  assert.equal(landingLocale(null, "ko;q=2,zh;q = 0,ja;q=.7"), "ja");
  assert.equal(matchLocale(["zh-!", "ja-"]), null);
});
