import { test } from "node:test";
import assert from "node:assert/strict";
import { practiceOptions, summarizePatterns } from "./patterns.ts";
import { patterns } from "../i18n/patterns.ts";

test("only complete, valid responses with applicable situations get reports",()=>{
  for(const a of [[],Array(9),Array(9).fill(3),Array(9).fill(4),Array(9).fill(-1),Array(9).fill(.5)]) assert.equal(summarizePatterns(a),null);
});
test("dimensions have independent denominators, including empty and tied groups",()=>{
  const report = summarizePatterns([2,3,1,3,3,3,2,0,1]);
  assert.deepEqual(report?.map(x=>[x.often,x.applicable]),[[1,2],[0,0],[1,3]]);
});
test("matching four-language question structures",()=>{
  for(const c of Object.values(patterns)){
    assert.deepEqual(c.sets.map(s=>s.group),[1,5,8,6,3,4,7,10]);
    assert.equal(new Set(c.sets.flatMap(s=>s.axes.flatMap(a=>a.items))).size,72);
    for(const s of c.sets){
      assert.deepEqual(s.axes.map(x=>x.items.length),[3,3,3]);
      assert.equal(new Set(s.axes.flatMap(x=>x.items)).size,9);
    }
  }
});

test("practice options separate frequent habits and new ideas, excluding inapplicable items",()=>{
  assert.deepEqual(practiceOptions([0,1,2,3,2,1,0,3,3]),[[2,4],[0,1,5,6]]);
  assert.deepEqual(practiceOptions(Array(9).fill(3)),[[],[]]);
  assert.deepEqual(practiceOptions([1]),[[],[]]);
});
