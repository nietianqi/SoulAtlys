import { test } from "node:test";
import assert from "node:assert/strict";
import { topics as en } from "../content/love/en.ts";
import { topics as ja } from "../content/love/ja.ts";
import { topics as ko } from "../content/love/ko.ts";
import { topics as zh } from "../content/love/zh-Hans.ts";
import { isLoveTopic, isSafetyTopic, LOVE_LINKS, LOVE_TOPICS, needsHelp } from "./love.ts";

test("every language has the same ten topics with twelve different situations", () => {
  for (const topics of [zh, ja, en, ko]) {
    assert.deepEqual(Object.keys(topics), [...LOVE_TOPICS]);
    const questions = LOVE_TOPICS.flatMap((k) => {
      assert.equal(topics[k].items.length, 12);
      // 讲关系安全的专题不能带着问题去抽牌
      if (isSafetyTopic(k)) assert.equal(k in LOVE_LINKS, false);
      else assert.ok(LOVE_LINKS[k].scene && LOVE_LINKS[k].spread);
      return topics[k].items.map((item) => {
        assert.ok(item.every((text) => text.trim()));
        return item[0];
      });
    });
    assert.equal(new Set(questions).size, 120);
  }
});

test("situations about control, violence or threats lead to help in every language", () => {
  const listed = (topics: typeof zh) => LOVE_TOPICS.flatMap((k) => topics[k].items.filter((_, i) => needsHelp(k, i)).map((item) => item.join(" ")));
  for (const [topics, words] of [[zh, ["手机", "摔东西", "活不下去", "不敢说", "少和朋友"]], [ja, ["スマホ", "投げ", "生きていけない", "言えない", "友だちや家族"]],
    [en, ["check my phone", "throw things", "live without me", "dare say no", "friends and family"]], [ko, ["휴대폰", "던져", "못 살아", "싫다고", "친구나 가족"]]] as const) {
    const texts = listed(topics);
    assert.equal(texts.length, 6);
    for (const word of words) assert.ok(texts.some((text) => text.includes(word)), word);
  }
});

test("only known topics open a page", () => {
  assert.equal(isLoveTopic("crush"), true);
  assert.equal(isLoveTopic("toString"), false);
});
