import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { onShelf, textsReady } from "./shelf.ts";

const g = globalThis as Record<string, unknown>;
let added: string[];
let page: EventTarget;

beforeEach(() => {
  added = [];
  page = new EventTarget();
  delete g.saTexts;
  g.window = Object.assign(page, { setInterval, clearInterval });
  g.document = {
    querySelector: () => null,
    createElement: () => ({ src: "" }),
    head: { append: (tag: { src: string }) => added.push(tag.src) },
  };
});
afterEach(() => {
  delete g.window;
  delete g.document;
  delete g.saTexts;
});

const arrive = (locale: string, texts: Record<string, unknown>) => {
  (g.saTexts ??= {} as Record<string, unknown>);
  (g.saTexts as Record<string, unknown>)[locale] = texts;
  page.dispatchEvent(new Event("sa-texts"));
};

test("文字一开始就在，不用等", () => {
  arrive("en", { hello: "Hello" });
  assert.equal(textsReady("en", "/texts/en.js"), null);
  assert.equal(onShelf("hello").en, "Hello");
  assert.deepEqual(added, []);
});

test("等过的，到了以后仍然返回同一个 Promise，否则 React 重画时会报错", async () => {
  const first = textsReady("ja", "/texts/ja.js");
  assert.ok(first);
  assert.equal(textsReady("ja", "/texts/ja.js"), first);
  arrive("ja", { hello: "こんにちは" });
  await first;
  assert.equal(textsReady("ja", "/texts/ja.js"), first);
  assert.deepEqual(added, ["/texts/ja.js"]);
});

test("还没到就去取，会说清楚缺哪个文件的哪种语言", () => {
  assert.throws(() => onShelf("hello").ko, /hello.*ko/);
});
