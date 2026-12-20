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
