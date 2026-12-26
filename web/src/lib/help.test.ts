// 运行：pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { locales } from "../i18n/config.ts";
import { help } from "../i18n/help.ts";
import { dial, guessRegion, HELP, HELP_CHECKED, REGIONS } from "./help.ts";

test("每个地区都有急救电话，每条热线四种语言都写了名称和说明，都有核对用的来源", () => {
  const ids = REGIONS.flatMap((r) => HELP[r].lines.map((l) => l.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const r of REGIONS) {
    assert.ok(HELP[r].emergency.length > 0, r);
    assert.ok(r === "OTHER" || HELP[r].lines.length > 0, r);
    for (const { tel, source, site } of HELP[r].lines) {
      assert.match(tel, /^[#\d][\d -]+$/);
      assert.ok(source.startsWith("https://") && (!site || site.startsWith("https://")), tel);
    }
  }
  assert.match(HELP_CHECKED, /^20\d\d-\d\d-\d\d$/);
  for (const l of locales) {
    assert.deepEqual(Object.keys(help[l].lines).sort(), [...ids].sort(), l);
    assert.deepEqual(Object.keys(help[l].regions).sort(), [...REGIONS].sort(), l);
    assert.ok(help[l].note.includes("{date}"), l);
    // 不留方括号占位文字
    assert.ok(Object.values(help[l].lines).flat().every((text) => !/[[【［]/.test(text)), l);
  }
});

test("急救号码按当地的来：中国的 119 是火警，不能写成急救", () => {
  const medical = (r: (typeof REGIONS)[number]) => HELP[r].emergency.find((e) => e.for !== "police")?.tel;
  assert.deepEqual(REGIONS.map(medical), ["119", "120", "119", "999", "119", "911", "911", "999", "000", "112"]);
  assert.equal(HELP.KR.emergency.find((e) => e.for === "police")?.tel, "112");
});

test("拨号链接去掉空格和横线，# 要转义", () => {
  assert.equal(dial("0120-279-338"), "tel:0120279338");
  assert.equal(dial("116 123"), "tel:116123");
  assert.equal(dial("#8008"), "tel:%238008");
});

test("按时区猜所在的地方；读不到时按界面语言；不认识的时区给通用的", () => {
  assert.equal(guessRegion("Asia/Tokyo", "zh-Hans"), "JP");
  assert.equal(guessRegion("Asia/Shanghai", "ja"), "CN");
  assert.equal(guessRegion("America/New_York", "zh-Hans"), "US");
  assert.equal(guessRegion("America/Toronto", "en"), "CA");
  assert.equal(guessRegion("America/Indiana/Knox", "en"), "US");
  assert.equal(guessRegion("America/Sao_Paulo", "en"), "OTHER");
  assert.equal(guessRegion("Europe/Paris", "zh-Hans"), "OTHER");
  assert.deepEqual(locales.map((l) => guessRegion(undefined, l)), ["CN", "JP", "OTHER", "KR"]);
  assert.equal(guessRegion("UTC", "ja"), "JP");
});
