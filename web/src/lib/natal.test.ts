import assert from "node:assert/strict";
import {test} from "node:test";
import {instants,natal} from "./natal.ts";

test("local time gaps, folds, midnight, leap year",()=>{
  assert.equal(instants("2024-03-10T02:30","America/New_York").length,0);
  assert.deepEqual(instants("2024-11-03T01:30","America/New_York"),[Date.UTC(2024,10,3,5,30),Date.UTC(2024,10,3,6,30)]);
  assert.deepEqual(instants("2000-01-01T00:00","Asia/Tokyo"),[Date.UTC(1999,11,31,15)]);
  assert.deepEqual(instants("2001-02-29T00:00","Asia/Tokyo"),[]);
});
test("J2000 geocentric ecliptic, local ascendant and equal houses",()=>{
  const t=Date.UTC(2000,0,1,12);
  const a=natal(t,0,0), b=natal(t,35,139);
  assert.ok(Math.abs(a.planets[0]-280.37)<0.05);
  assert.ok(Math.abs(a.planets[1]-223.32)<0.1);
  assert.ok(a.asc>10 && a.asc<13);
  assert.ok(a.mc>279 && a.mc<281);
  assert.deepEqual(a.planets,b.planets);
  assert.notEqual(a.asc,b.asc);
  assert.equal(a.planets.length,10);
  assert.ok(b.houses.every(h=>h>=1 && h<=12));
  assert.throws(()=>natal(t,90,0));
});
