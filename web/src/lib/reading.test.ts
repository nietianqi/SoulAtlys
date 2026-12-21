import { test } from "node:test";
import assert from "node:assert/strict";
import { reading } from "../i18n/reading.ts";
import { readingAngle, readingTheme } from "./reading.ts";

test("the same card, date and theme are required to restore a perspective",()=>{
  const item={date:"2026-12-20",code:"STAR",theme:"LOVE",angle:0};
  const get=(v:unknown)=>readingAngle(v,item.date,item.code,"LOVE");
  assert.equal(get(item),0);
  for(const diff of [{angle:3},{angle:-1},{angle:"1"},{theme:null},{date:"2026-12-21"},{code:"MOON"}]){
    assert.equal(get({...item,...diff}),null);
  }
  assert.equal(get(null),null);
  assert.equal(readingTheme("invalid"),null);
  assert.equal(readingTheme("WORK"),"WORK");
});
test("all question paths have distinct questions and actions in all languages",()=>{
  for(const copy of Object.values(reading)){
    const paths=Object.values(copy.prompts).flat();
    assert.equal(new Set(paths.map(p=>p.ask)).size,15);
    assert.equal(new Set(paths.map(p=>p.act)).size,15);
    assert.ok(paths.every(p=>p.ask.trim()&&p.act.trim()));
  }
});

import { choices } from "../i18n/choices.ts";

test("each locale offers 30 distinct prompts and actions across both reading modes",()=>{
  for (const key of Object.keys(choices) as (keyof typeof choices)[]) {
    const paths=choices[key];
    assert.equal(paths.angles.length,3);
    for(const group of Object.values(paths.prompts)) assert.equal(group.length,3);
    const all=[...Object.values(paths.prompts).flat(),...Object.values(reading[key].prompts).flat()];
    assert.equal(new Set(all.map(p=>p.ask)).size,30);
    assert.equal(new Set(all.map(p=>p.act)).size,30);
  }
});
