// 运行：pnpm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { practice as en } from "../content/practice/en.ts";
import { practice as ja } from "../content/practice/ja.ts";
import { practice as ko } from "../content/practice/ko.ts";
import { practice as zh } from "../content/practice/zh-Hans.ts";
import { afterPractice } from "../i18n/afterPractice.ts";
import { locales } from "../i18n/config.ts";
import { myGrowth } from "../i18n/myGrowth.ts";
import { PUBLIC_PAGES } from "./pages.ts";
import { practiceSummary, WORRY_MINUTES, breathAt, breathSeconds, FEELINGS, GROUND, isPractice, muscleAt, PATTERNS, practicePath, PRACTICE_PATHS, PRACTICES, RELAX, shuffled, SOURCES, TENSE, SLOW_MINUTES, timedBreath, remainingTime, worryText, written, type PracticeText } from "./practice.ts";

const all: Record<(typeof locales)[number], PracticeText> = { "zh-Hans": zh, ja, en, ko };
const width = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);
/** 不保证效果，也不说能治好 */
const banned = { "zh-Hans": /注定|必定|一定会|治愈|根治|立刻见效/, ja: /必ず|絶対に|治ります|完治/, en: /guaranteed|cures?\b|always works/i, ko: /반드시|완치|틀림없이/ };

test("四种语言的结构一样，标题和说明的长度合适", () => {
  const shape = (t: PracticeText) => [
    PRACTICE_PATHS.map((p) => [t.pages[p].how.list.length, t.pages[p].parts.length, t.pages[p].faq.length]),
    t.breath.patterns.length, t.muscle.steps.length, t.ground.steps.length, t.shuffle.words.length, t.thought.fields.length,
  ];
  for (const l of locales) {
    const t = all[l];
    assert.deepEqual(shape(t), shape(zh), l);
    for (const { search } of [t.hub, ...PRACTICE_PATHS.map((p) => t.pages[p])]) {
      assert.ok(width(search.title) <= 62, `${l} ${search.title} ${width(search.title)}`);
      assert.ok(width(search.description) >= 90 && width(search.description) <= 240, `${l} ${search.title} ${width(search.description)}`);
    }
    assert.doesNotMatch(JSON.stringify(t), banned[l], l);
    assert.equal(t.hub.name, myGrowth[l].exercises, l);
    // 标题里写了几个练习，就要真的有几个
    assert.ok(t.hub.search.title.includes(String(PRACTICE_PATHS.length)), l);
  }
});

test("互相链接的页面都在公开清单里，每页都有出处", () => {
  const listed = PUBLIC_PAGES.map((p) => p.path);
  for (const path of PRACTICE_PATHS) {
    for (const to of [path, ...PRACTICES[path].next]) assert.ok(listed.includes(to), to);
    assert.ok(!PRACTICES[path].next.includes(path), path);
    for (const key of PRACTICES[path].sources) assert.ok(SOURCES[key][1].startsWith("https://"), key);
  }
  assert.equal(isPractice("/practice"), false);
  assert.equal(isPractice("/toString"), false);
});

test("呼吸的节奏：每一秒该做什么、还剩几秒", () => {
  const [slow, box, long] = PATTERNS;
  assert.deepEqual([slow, box, long].map(breathSeconds), [120, 128, 76]);
  assert.deepEqual(breathAt(slow, 0), { round: 1, phase: 0, left: 4, size: 0.25 });
  assert.deepEqual(breathAt(slow, 3), { round: 1, phase: 0, left: 1, size: 1 });
  // 没有停住的那一种，吸完直接呼
  assert.equal(breathAt(slow, 4).phase, 2);
  assert.equal(breathAt(slow, 9).left, 1);
  assert.deepEqual(breathAt(slow, 10), { round: 2, phase: 0, left: 4, size: 0.25 });
  assert.deepEqual([0, 4, 8, 12].map((s) => breathAt(box, s).phase), [0, 1, 2, 3]);
  assert.deepEqual([4, 11, 18].map((s) => breathAt(long, s)).map(({ phase, left }) => [phase, left]), [[1, 7], [2, 8], [2, 1]]);
  // 走完以后停在最后一秒，不会算到下一轮
  assert.equal(breathAt(long, 76).round, 4);
});

test("页面写的秒数和计时一致", () => {
  assert.equal(muscleAt(TENSE - 1, 7).tense, true);
  assert.deepEqual(muscleAt(TENSE, 7), { step: 0, tense: false, left: RELAX });
  assert.deepEqual(muscleAt(TENSE + RELAX, 7), { step: 1, tense: true, left: TENSE });
  assert.equal(muscleAt(9999, 7).step, 6);
  for (const l of locales) {
    const { pages, muscle, ground, breath } = all[l];
    for (const n of [TENSE, RELAX]) assert.ok(pages["/practice/muscle-relaxation"].lead.includes(String(n)), l);
    assert.ok(muscle.steps.length * (TENSE + RELAX) < 180, l);
    ground.steps.forEach(([title], i) => assert.ok(title.includes(String(GROUND[i])), `${l} ${title}`));
    PATTERNS.forEach(({ beats }, i) => {
      const shown = breath.patterns[i][1].match(/\d+/g) ?? [];
      assert.deepEqual([...new Set(shown)], [...new Set(beats.filter(Boolean).map(String))], `${l} ${breath.patterns[i]}`);
    });
  }
});

test("随机词没有重复，打乱后一个不少", () => {
  for (const l of locales) assert.equal(new Set(all[l].shuffle.words).size, all[l].shuffle.words.length, l);
  const mixed = shuffled([1, 2, 3, 4, 5], () => 0);
  assert.deepEqual([...mixed].sort(), [1, 2, 3, 4, 5]);
  assert.notDeepEqual(mixed, [1, 2, 3, 4, 5]);
});

test("复制的文字：没写的跳过，担心的事按能不能做分开", () => {
  assert.equal(written([["甲", " 一 "], ["乙", "  "], ["丙", "三"]]), "甲\n一\n\n丙\n三");
  assert.equal(written([["甲", ""]]), "");
  const text = worryText([
    { id: 1, text: "报告", can: true, step: "周一写提纲" },
    { id: 2, text: "天气", can: false, step: "留着的旧内容" },
    { id: 3, text: "搬家", can: null, step: "" },
  ], zh.worry);
  assert.equal(text, "能做点什么的\n・报告 → 周一写提纲\n\n留到担忧时间的\n・天气\n\n在担心什么？\n・搬家");
});

test("自选时长按完整呼吸轮次结束，另外两种模式不延长", () => {
  for (const m of SLOW_MINUTES) {
    const slow = timedBreath(0, m);
    assert.equal(breathSeconds(slow), m * 60);
    assert.equal(breathAt(slow, m * 60 - 1).left, 1);
    assert.equal(breathAt(slow, m * 60 - 1).phase, 2);
    for (const i of [1, 2]) assert.equal(timedBreath(i, m), PATTERNS[i]);
  }
  assert.deepEqual([300, 61, 59, 0, -1].map(remainingTime), ["5:00", "1:01", "0:59", "0:00", "0:00"]);
});

test("四语示例逐格对应，示例不能混入用户空白记录", () => {
  for (const l of locales) {
    const { thought, breath } = all[l];
    assert.ok(breath.minute.includes("{n}"));
    assert.equal(thought.fields.length, 7);
    assert.equal(thought.examples.length, 2);
    for (const { answers } of thought.examples) {
      assert.equal(answers.length, thought.fields.length);
      assert.ok(answers.every((s) => s.trim() && s.length <= 250));
    }
    assert.equal(written(thought.fields.map(([label]) => [label, ""])), "");
  }
});

test("做完以后问感觉：名字和页面一致，后端认得每一个练习", () => {
  for (const l of locales) {
    assert.deepEqual(afterPractice[l].names, Object.fromEntries(PRACTICE_PATHS.map((p) => [p, all[l].pages[p].name])), l);
    assert.doesNotMatch(JSON.stringify(afterPractice[l]), banned[l], l);
  }
  const java = readFileSync(new URL("../../../server/src/main/java/com/soulatlys/practice/PracticeController.java", import.meta.url), "utf8");
  const known = [.../PRACTICES = Set\.of\(([^)]*)\)/.exec(java)![1].matchAll(/"([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(known.sort(), PRACTICE_PATHS.map((p) => p.split("/")[2]).sort());
  assert.match(java, new RegExp(`enum Feeling \\{ ${FEELINGS.join(", ")} \\}`));
  assert.equal(practicePath({ practice: "breathing" }), "/practice/breathing");
  assert.equal(practicePath({ practice: "gone" }), null);
});

test("目录按默认时长筛选，手动练习不虚报时间，计时和示例与四语正文一致", () => {
  for (const lang of locales) {
    const t = all[lang];
    const items = practiceSummary(t);
    assert.deepEqual(items.filter(i => i.quick).map(i => i.path), ["/practice/breathing", "/practice/muscle-relaxation"]);
    assert.deepEqual(items.filter(i => i.writing).map(i => i.path), ["/practice/worry-time", "/practice/thought-record"]);
    assert.equal(items.find(i => i.path === "/practice/cognitive-shuffle")?.timing, "6:24");
    assert.equal(items.find(i => i.path === "/practice/muscle-relaxation")?.timing, "2:20");
    assert.deepEqual(t.catalog.timing[2].match(/\d+/g)?.map(Number), [...WORRY_MINUTES]);
    assert.equal(t.worry.cases.length, 2);
    assert.ok(t.worry.cases.every(row => row.every(cell => cell.trim())));
    assert.equal(worryText([], t.worry), "");
  }
});
