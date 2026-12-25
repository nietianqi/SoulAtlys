import { Body, Ecliptic, GeoVector, SiderealTime } from "astronomy-engine";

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
