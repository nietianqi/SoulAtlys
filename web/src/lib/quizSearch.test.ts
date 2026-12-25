// 运行：pnpm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { locales } from "../i18n/config.ts";
import { quizSearch } from "../i18n/quizSearch.ts";

type Quiz = { slug: string; minutes: number; questions: unknown[] };
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);
/** 有商标的测评名称，和只有医生才能下的结论 */
const banned = /MBTI|HSP|16\s?(型|personalit)|霍兰德|ホランド|Holland|홀랜드|九型|エニアグラム|抑郁症|焦虑症|うつ病|不安障害|depression|disorder|우울증|장애/i;

test("每套测评四种语言都有搜索标题、说明和一段问答，长短合适", () => {
  for (const locale of locales) {
    const quizzes = (JSON.parse(readFileSync(new URL(`../../../server/src/main/resources/content/${locale}/quizzes.json`, import.meta.url), "utf8")) as { quizzes?: Quiz[] });
    const list = Array.isArray(quizzes) ? (quizzes as Quiz[]) : quizzes.quizzes!;
    assert.deepEqual(Object.keys(quizSearch[locale]).sort(), list.map((q) => q.slug).sort(), locale);
    const seen = new Set<string>();
    for (const { slug, minutes, questions } of list) {
      const copy = quizSearch[locale][slug];
      const [title, description, question, answer] = copy.map((text) => text.replace("{n}", String(questions.length)).replace("{m}", String(minutes)));
      const at = `${locale} ${slug}`;
      assert.ok(width(title) <= 62, `${at} 标题太长：${width(title)}`);
      assert.ok(width(description) >= 90 && width(description) <= 240, `${at} 说明长度 ${width(description)}`);
      assert.ok(description.includes(String(questions.length)) && description.includes(String(minutes)), `${at} 说明里要有题数和分钟数`);
      assert.ok(question && width(answer) >= 120, at);
      assert.doesNotMatch(copy.join(), banned, at);
      assert.doesNotMatch(title + description + question + answer, /[{}]/, at);
      seen.add(title);
    }
    assert.equal(seen.size, list.length, `${locale} 有重复的标题`);
  }
});
