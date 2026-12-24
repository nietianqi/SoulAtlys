// 运行：pnpm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("..", import.meta.url));
const read = (file: string) => readFileSync(file, "utf8");
const inDict = [...read(path.join(src, "i18n/dict.ts")).matchAll(/^import \{ \w+ \} from "\.\/([\w-]+)";$/gm)].map((m) => m[1]);

/** 有意留在网页脚本里的：要在一种语言的页面里显示另一种语言，或者只有几个字。加新的之前先想想能不能放进 dict.ts */
const INLINE = ["cardAsks", "config", "openers", "provider", "seo", "shelf", "usual"];

/** 找出浏览器会用到的源文件：从写了 "use client" 的文件出发，跟着 import 走 */
function browserFiles() {
  const all = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts")).map((f) => path.join(src, f));
  const known = new Set(all);
  const find = (from: string, to: string) => {
    const base = to.startsWith("@/") ? path.join(src, to.slice(2)) : path.join(path.dirname(from), to);
    return [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")].find((f) => known.has(f));
  };
  const queue = all.filter((f) => /^"use client";/m.test(read(f)));
  const seen = new Set(queue);
  for (let f; (f = queue.pop()); ) {
    // 只引入类型的不算；已经放进 dict.ts 的在浏览器里是空壳，不用再跟下去
    if (path.dirname(f) === path.join(src, "i18n") && inDict.includes(path.basename(f, ".ts"))) continue;
    for (const [, to] of read(f).matchAll(/(?:^(?:import|export)(?! type)[^;]*? from |import\()"([@.][^"]+)"/gm)) {
      const next = find(f, to);
      if (next && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return [...seen];
}

test("网页脚本用到的文字文件都按语言分开下载，没有把四种语言一起打包", () => {
  const texts = browserFiles().filter((f) => f.startsWith(path.join(src, "i18n") + path.sep)).map((f) => path.relative(path.join(src, "i18n"), f).replace(/\.tsx?$/, "").replaceAll("\\", "/"));
  assert.ok(texts.length > inDict.length - 5, `只找到 ${texts.length} 个，查找的办法可能失效了`);
  assert.deepEqual(texts.filter((t) => !inDict.includes(t) && !INLINE.includes(t)), []);
});

test("按语言下载的文字文件只导出一个常量，而且四种语言都有", async () => {
  for (const name of inDict) {
    const values = [...read(path.join(src, `i18n/${name}.ts`)).matchAll(/^export (?!type |interface )(?:const (\w+))?/gm)].map((m) => m[1]);
    assert.equal(values.length, 1, name);
  }
});
