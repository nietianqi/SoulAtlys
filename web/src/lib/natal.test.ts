import assert from "node:assert/strict";
import {test} from "node:test";
import {CombineRotation,HorizonFromVector,MakeTime,Observer,Rotation_ECT_EQD,Rotation_EQD_HOR,RotateVector,Vector} from "astronomy-engine";
import {instants} from "./birth.ts";
import {natal} from "./natal.ts";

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

// 另一种算法：把黄道上的点转到当地的地平坐标。上升点要正好在东边的地平线上，天顶点要在子午线上
test("ascendant is on the eastern horizon and midheaven on the meridian",()=>{
  const cases=[["1961-08-05T05:24Z",21.3,-157.87],["1987-03-15T22:30Z",35.68,139.65],["2005-11-02T13:07Z",-33.87,151.21],["2024-06-21T00:00Z",60,24.9],["1950-01-01T03:00Z",51.5,0]] as const;
  for(const [at,lat,lon] of cases){
    const time=MakeTime(new Date(at)), chart=natal(Date.parse(at),lat,lon);
    const turn=CombineRotation(Rotation_ECT_EQD(time),Rotation_EQD_HOR(time,new Observer(lat,lon,0)));
    const seen=(deg:number)=>{const a=deg*Math.PI/180;return HorizonFromVector(RotateVector(turn,new Vector(Math.cos(a),Math.sin(a),0,time)),"");};
    const rising=seen(chart.asc), top=seen(chart.mc);
    assert.ok(Math.abs(rising.lat)<0.02 && rising.lon>0 && rising.lon<180,`${at} ASC`);
    assert.ok(Math.abs(Math.sin(top.lon*Math.PI/180))<0.001 && top.lat>0,`${at} MC`);
  }
});

// 对照值来自 NASA JPL Horizons（地心、视黄经），时间是随便选的
test("planets agree with JPL Horizons within one arcminute",()=>{
  const jpl={
    "1987-03-15T22:30Z":[354.8047,179.4232,330.4068,314.8405,45.9844,3.1452,260.968,266.6119,277.828,219.6793],
    "2024-06-21T00:00Z":[90.1252,257.0808,97.7723,94.5896,38.7057,66.0102,349.3634,55.2422,359.8964,301.5856],
  };
  for(const [at,expected] of Object.entries(jpl)) natal(Date.parse(at),0,0).planets.forEach((lon,i)=>
    assert.ok(Math.abs((lon-expected[i]+540)%360-180)*60<1,`${at} ${i}`));
});
