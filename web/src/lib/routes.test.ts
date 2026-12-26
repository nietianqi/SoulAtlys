// 运行：pnpm test
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { localizedPath, offeredLocale, SECTIONS } from "./routes.ts";

test("一级路径和 app/[locale] 下面的文件夹一致", () => {
  const root = fileURLToPath(new URL("../app/[locale]/", import.meta.url));
  const dirs = (at: string) => readdirSync(at, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const found = new Set(dirs(root).flatMap((d) => (d.startsWith("(") ? dirs(root + d) : [d])));
  assert.deepEqual([...SECTIONS].sort(), [...found].sort());
});

test("没写语言的网址按自己选过的、浏览器的语言补上", () => {
  assert.deepEqual(localizedPath("/tarot/daily", null, "zh-CN,zh;q=0.9"), { to: "/zh-Hans/tarot/daily", fixed: false });
  assert.deepEqual(localizedPath("/tarot/daily/", "ko", "zh-CN"), { to: "/ko/tarot/daily", fixed: false });
  assert.deepEqual(localizedPath("/library", null, "fr-FR"), { to: "/en/library", fixed: false });
});

test("语言写法不对的换成正确的，不看浏览器语言", () => {
  for (const [from, to] of [["/zh/tarot", "/zh-Hans/tarot"], ["/zh-CN", "/zh-Hans"], ["/zh-tw/love/silence", "/zh-Hans/love/silence"], ["/JA/library", "/ja/library"], ["/jp", "/ja"], ["/en-US/", "/en"], ["/kr/zodiac", "/ko/zodiac"]])
    assert.deepEqual(localizedPath(from, "en", "en"), { to, fixed: true }, from);
});

test("已经带语言的、没有这个页面的都不动，也不会跳到别的网站", () => {
  for (const path of ["/ja/tarot", "/zh-Hans", "/wp-admin", "/tarots", "//evil.example/tarot", "/constructor"]) assert.equal(localizedPath(path, null, "ja"), null, path);
  assert.equal(localizedPath("/zh//evil.example", null, "ja")?.to.startsWith("//"), false);
});

test("页面和常用的语言不同才提示，自己选过的优先", () => {
  assert.equal(offeredLocale("ja", null, ["zh-CN", "ja"]), "zh-Hans");
  assert.equal(offeredLocale("ja", "ja", ["zh-CN"]), null);
  assert.equal(offeredLocale("en", "ko", ["en-US"]), "ko");
  assert.equal(offeredLocale("ja", null, ["ja-JP", "en"]), null);
  assert.equal(offeredLocale("ja", null, ["fr-FR"]), null);
});
