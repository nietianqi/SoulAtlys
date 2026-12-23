import { test } from "node:test";
import assert from "node:assert/strict";
import { highlightPatterns, practiceOptions, summarizePatterns } from "./patterns.ts";
import { patterns } from "../i18n/patterns.ts";

const nine = [3,3,3];

test("only complete, valid responses with applicable situations get reports",()=>{
  for(const a of [[],Array(9),Array(9).fill(3),Array(9).fill(4),Array(9).fill(-1),Array(9).fill(.5)]) assert.equal(summarizePatterns(a,nine),null);
});
test("dimensions have independent denominators, including empty and tied groups",()=>{
  const report = summarizePatterns([2,3,1,3,3,3,2,0,1],nine);
  assert.deepEqual(report?.map(x=>[x.often,x.applicable]),[[1,2],[0,0],[1,3]]);
});
test("matching four-language question structures",()=>{
  for(const c of Object.values(patterns)){
    assert.deepEqual(c.sets.map(s=>s.group),[1,5,8,6,3,4,7,10,2,9,11]);
    assert.equal(c.summary.length,3);
    assert.ok(c.summary[0].includes("{names}") && c.summary[1].includes("{names}"));
    // Any number of questions is fine, as long as the four languages match and nothing repeats.
    const items=c.sets.flatMap(s=>s.axes.flatMap(x=>x.items));
    assert.equal(new Set(items).size,items.length);
    assert.deepEqual(c.sets.map(s=>s.axes.map(x=>x.items.length)),patterns["zh-Hans"].sets.map(s=>s.axes.map(x=>x.items.length)));
    assert.ok(c.sets.every(s=>s.axes.every(x=>x.items.length>0)));
  }
});

test("the summary names the most and least frequent areas without breaking ties",()=>{
  assert.deepEqual(highlightPatterns([2,2,2,1,1,1,0,0,0],nine),{most:[0],least:[2],even:false});
  assert.deepEqual(highlightPatterns([2,2,2,2,2,2,0,3,3],nine),{most:[0,1],least:[2],even:false});
  assert.deepEqual(highlightPatterns(Array(9).fill(1),nine),{most:[],least:[],even:true});
  assert.deepEqual(highlightPatterns([2,1,0,3,3,3,3,3,3],nine),{most:[],least:[],even:false});
  assert.deepEqual(highlightPatterns(Array(9).fill(3),nine),{most:[],least:[],even:false});
});

test("practice options separate frequent habits and new ideas, excluding inapplicable items",()=>{
  assert.deepEqual(practiceOptions([0,1,2,3,2,1,0,3,3],nine),[[2,4],[0,1,5,6]]);
  assert.deepEqual(practiceOptions(Array(9).fill(3),nine),[[],[]]);
  assert.deepEqual(practiceOptions([1],nine),[[],[]]);
});

test("areas can have any number of questions, and different numbers",()=>{
  const sizes=[1,5,2], answers=[2, 0,1,3,2,2, 0,0];
  assert.deepEqual(summarizePatterns(answers,sizes)?.map(x=>[x.start,x.often,x.applicable]),[[0,1,1],[1,2,4],[6,0,2]]);
  assert.deepEqual(highlightPatterns(answers,sizes),{most:[0],least:[2],even:false});
  assert.equal(summarizePatterns(answers,[1,5,3]),null);
  assert.equal(summarizePatterns(Array(300).fill(1),[100,100,100])?.length,3);
});
