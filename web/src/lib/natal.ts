import { Body, Ecliptic, GeoVector, SiderealTime } from "astronomy-engine";

export const places = [
  ["Tokyo",35.6762,139.6503,"Asia/Tokyo"],["Osaka",34.694,135.502,"Asia/Tokyo"],
  ["Beijing",39.904,116.407,"Asia/Shanghai"],["Shanghai",31.23,121.47,"Asia/Shanghai"],
  ["Hong Kong",22.32,114.17,"Asia/Hong_Kong"],["Taipei",25.03,121.56,"Asia/Taipei"],
  ["Seoul",37.5665,126.978,"Asia/Seoul"],["Singapore",1.35,103.82,"Asia/Singapore"],
  ["London",51.51,-0.128,"Europe/London"],["New York",40.713,-74.006,"America/New_York"],
  ["Sydney",-33.87,151.21,"Australia/Sydney"],
] as const;

// Collect offsets on both sides of a possible time-zone transition and round-trip each candidate.
export function instants(local:string,zone:string) {
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local)) return [];
  const wall=Date.parse(local+":00Z");
  if(!Number.isFinite(wall) || new Date(wall).toISOString().slice(0,16)!==local) return [];
  const format=new Intl.DateTimeFormat("sv-SE",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  const civil=(ms:number)=>Date.parse(format.format(ms).replace(" ","T")+"Z");
  const candidates=[-86400000,0,86400000].map(d=>wall+wall+d-civil(wall+d));
  return [...new Set(candidates)].filter(n=>civil(n)===wall).sort((a,b)=>a-b);
}

const rad=Math.PI/180;
const wrap=(a:number)=>(a%360+360)%360;
const bodies=[Body.Sun,Body.Moon,Body.Mercury,Body.Venus,Body.Mars,Body.Jupiter,Body.Saturn,Body.Uranus,Body.Neptune,Body.Pluto];
export function natal(ms:number,lat:number,lon:number) {
  if(!Number.isFinite(ms+lat+lon) || Math.abs(lat)>=66 || Math.abs(lon)>180) throw new RangeError();
  const date=new Date(ms);
  const theta=(15*SiderealTime(date)+lon)*rad;
  const eps=(23.439291-0.0130042*(ms-Date.UTC(2000,0,1,12))/3155760000000)*rad;
  const asc=wrap(Math.atan2(Math.cos(theta),-Math.sin(theta)*Math.cos(eps)-Math.tan(lat*rad)*Math.sin(eps))/rad);
  const mc=wrap(Math.atan2(Math.sin(theta),Math.cos(theta)*Math.cos(eps))/rad);
  const planets=bodies.map(body=>wrap(Ecliptic(GeoVector(body,date,true)).elon));
  return {asc,mc,planets,houses:planets.map(v=>1+Math.floor(wrap(v-asc)/30))};
}
