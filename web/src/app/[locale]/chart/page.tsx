"use client";

import { useState } from "react";
import fx from "@/components/divination/fx/fx.module.css";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";
import { TopBar } from "@/components/shell/TopBar";
import { stars } from "@/i18n/stars";
import { aspect } from "@/lib/divination";

import {growth} from "@/i18n/growth";
import {instants,natal,places} from "@/lib/natal";

type ChartData=ReturnType<typeof natal>;
const symbols="☉☽☿♀♂♃♄♅♆♇";
function Wheel({chart}:{chart:ChartData}){
  const angle=(lon:number)=>(180+chart.asc-lon)*Math.PI/180;
  function xy(lon:number,r:number){
    return {x:160+r*Math.cos(angle(lon)),y:160+r*Math.sin(angle(lon))};
  }
  return <svg viewBox="0 0 320 320" className={`mx-auto w-full max-w-sm ${fx.wheelIn}`} aria-hidden="true">
    <circle cx="160" cy="160" r="158" fill="#121b42"/>
    {[36,109,130,153].map(r=><circle key={r} cx="160" cy="160" r={r} fill="none" stroke="#e8ca8c" opacity=".65"/>)}
    {Array.from({length:12},(_,i)=>{
      const a=xy(i*30,130),b=xy(i*30,153),h=xy(chart.asc+i*30,109);
      return <g key={i}>
        <path d={`M${a.x} ${a.y}L${b.x} ${b.y}M160 160L${h.x} ${h.y}`} stroke="#f4d59b" strokeOpacity=".4"/>
        <text {...xy(i*30+15,142)} fill="#ffdfac" textAnchor="middle" dy="5">{String.fromCharCode(9800+i)+"\uFE0E"}</text>
        <text {...xy(chart.asc+i*30+15,48)} fontSize="11" textAnchor="middle" fill="#aaaedc">{i+1}</text>
      </g>;
    })}
    {chart.planets.map((lon,i)=>{
      const a=xy(lon,110),b=xy(lon,97-i%3*16);
      return <g key={i}>
        <circle cx={a.x} cy={a.y} r="2" fill="#fbe2bf"/>
        <text {...b} fill="#fff" textAnchor="middle" dy="5">{symbols[i]}</text>
      </g>;
    })}
    <text x="160" y="169" textAnchor="middle" fill="#ffe0a4" fontSize="27">✧</text>
  </svg>;
}

function Birth({label,onChange,chart}:{label:string;onChange:(c?:ChartData)=>void;chart?:ChartData}){
  const {locale}=useI18n();
  const g=growth[locale],s=stars[locale];
  const [place,choose]=useState(0);
  const [date,change]=useState("");
  const [lat,setLat]=useState(""),[lon,setLon]=useState(""),[zone,setZone]=useState("");
  const [error,fail]=useState(false);
  const [choices,setChoices]=useState<number[]>([]);
  function clear(){onChange();fail(false);setChoices([]);}
  function calculate(fold?:number){
    try {
      const city=places[place];
      const y=city?.[1]??Number(lat),x=city?.[2]??Number(lon);
      if((!city && (!lat.trim()||!lon.trim()||!zone.trim())) || date<"1900-01-01T00:00") throw Error();
      const times=instants(date,city?.[3]??zone.trim());
      if(times.length>1 && fold===undefined){setChoices(times);return;}
      const ms=times[fold??0];
      if(!Number.isFinite(ms)||ms>Date.now()) throw Error();
      onChange(natal(ms,y,x));fail(false);
    } catch {fail(true);}
  }
  return <section className="glass grid min-w-0 gap-3 rounded-3xl p-4">
    <h2 className="font-semibold">{label}</h2>
    <label className="min-w-0 text-sm">{g.date}<input type="datetime-local" min="1900-01-01T00:00" className="field min-w-0 max-w-full" value={date} onChange={e=>{clear();change(e.target.value);}}/></label>
    <label>{g.place}<select className="field" value={place} onChange={e=>{clear();choose(Number(e.target.value));}}>
      {places.map(([city],i)=><option key={city} value={i}>{city}</option>)}<option value="-1">{g.custom}</option>
    </select></label>
    {place<0 && <>{[[g.lat,lat],[g.lon,lon],[g.zone,zone]].map(([key,value],i)=>
      <label key={key}>{key}<input className="field" value={value} placeholder={["35.68","139.65","Asia/Tokyo"][i]} onChange={e=>{clear();[setLat,setLon,setZone][i](e.target.value);}}/></label>)}</>}
    <button className="btn-primary" onClick={()=>calculate()}>{g.calc}</button>
    {error && <p role="alert">{g.invalid}</p>}
    {choices.length>1 && <><p>{g.fold}</p>{choices.map((ms,i)=><button key={ms} className="btn-ghost glass" onClick={()=>calculate(i)}>{new Date(ms).toISOString()}</button>)}</>}
    {chart && <><Wheel chart={chart}/>
      {[...chart.planets,chart.asc,chart.mc].map((value,i)=><div key={i} className="flex flex-wrap justify-between gap-1 text-sm">
        <span>{[...s.bodies.slice(0,10),"ASC","MC"][i]}</span><span>{s.signs[Math.floor(value/30)]} {(Math.floor(value%30*100)/100).toFixed(2)}°</span>
        {i<10 && <span>{g.house} {chart.houses[i]}</span>}</div>)}
    </>}
  </section>;
}

export default function Chart(){
  const {locale,href}=useI18n();
  const d=discovery[locale],g=growth[locale],s=stars[locale];
  const [manual,setManual]=useState(false);
  const [pair,toggle]=useState(false);
  const [a,setA]=useState<ChartData>(),[b,setB]=useState<ChartData>();
  const other=pair?b:a;
  const matches=a && other ? a.planets.flatMap((p,i)=>other.planets.flatMap((q,j)=>{
    if(!pair && i>=j) return [];
    const m=aspect(p,q);
    return m?[<li key={i+"-"+j} className="glass rounded-2xl p-3 text-sm">{s.bodies[i]} × {s.bodies[j]} · {d.aspects[m.index]} {m.angle.toFixed(1)}°</li>]:[];
  })):[];
  return <main className="min-h-dvh pb-10">
    <TopBar title={d.chart} backHref={href("/explore#tarot")}/>
    <div className="mx-4 mb-4 flex rounded-full glass p-1">{[g.natal,g.manual].map((text,i)=>
      <button key={text} className="min-h-11 flex-1 rounded-full aria-pressed:bg-[var(--chip-on)]" aria-pressed={manual===!!i} onClick={()=>{setA(undefined);setB(undefined);setManual(!!i);}}>{text}</button>)}</div>
    {manual?<Manual/>:<div className="grid grid-cols-1 gap-4 px-4">
      <p className="text-xs text-muted">{g.note} · {g.caution}</p>
      <label><input type="checkbox" checked={pair} onChange={e=>{toggle(e.target.checked);setB(undefined);}}/> {d.compare}</label>
      <Birth label={d.people[0]} onChange={setA} chart={a}/>
      {pair && <Birth label={d.people[1]} onChange={setB} chart={b}/>}
      {a && other && <><h2>{d.orb} · {matches.length}</h2><ul className="grid gap-2">{matches.length?matches:d.empty}</ul></>}
    </div>}
  </main>;
}

function Manual(){
  const {locale,t} = useI18n();
  const d = discovery[locale], s = stars[locale];
  const [pair,toggle] = useState(false);
  const [values,set] = useState(()=>Array.from({length:6},()=>({sign:"",deg:""})));
  function update(i:number,part:Partial<typeof values[number]>){
    set(old=>old.map((v,j)=>i===j ? {...v,...part}:v));
  }
  const planets = [0,1,3].map(i=>s.bodies[i]);
  const points = values.slice(0,pair?6:3).map(({sign,deg},i)=>({
    label:d.people[Math.floor(i/3)]+" · "+planets[i%3],
    lon:sign && deg && Number(deg)>=0 && Number(deg)<30 ? Number(sign)*30+Number(deg) : NaN
  }));
  const matches = points.slice(0,3).flatMap((a,i)=>points.slice(pair?3:i+1).flatMap(b=>{
    const match=aspect(a.lon,b.lon);
    return match ? [<li className="glass rounded-2xl p-4" key={a.label+b.label}>
      <span className="text-accent">{d.aspects[match.index]} · {match.angle.toFixed(2)}°</span>
      <p>{a.label} × {b.label}</p></li>] : [];
  }));
  return <>
    <div className="grid gap-4 px-4">
      <p className="text-sm text-muted">{d.manual}</p>
      <label className="glass rounded-full p-3 text-center"><input type="checkbox" checked={pair} onChange={e=>toggle(e.target.checked)}/> {d.compare}</label>
      {d.people.slice(0,pair?2:1).map((person,k)=><section key={person} className="glass grid gap-3 rounded-3xl p-4">
        <h2 className="font-semibold">{person}</h2>
        {planets.map((body,j)=>{
          const i=k*3+j,v=values[i];
          return <div className="grid grid-cols-[1fr_40%_28%] items-center gap-1 text-sm" key={body}>
            {body}
            <select className="field min-w-0" aria-label={points[i].label} value={v.sign} onChange={e=>update(i,{sign:e.target.value})}>
              <option value="">—</option>{s.signs.map((name,n)=><option key={name} value={n}>{name}</option>)}
            </select>
            <input type="number" min="0" max="29.999999" step="any" className="field min-w-0 invalid:ring-1 invalid:ring-red-500" value={v.deg} aria-label={points[i].label+" °"} placeholder="0–29°" onChange={e=>update(i,{deg:e.target.value})}/>
          </div>;
        })}
      </section>)}
      <h2>{d.orb}</h2>
      <ul className="grid gap-2" aria-live="polite">{matches.length ? matches : <li>{d.empty}</li>}</ul>
      <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
    </div>
  </>;
}
