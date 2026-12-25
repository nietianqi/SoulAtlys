/** 出生地。四种语言的城市名在 content/tools/chart.ts，顺序要一样 */
export const places = [
  ["Tokyo",35.6762,139.6503,"Asia/Tokyo"],["Osaka",34.694,135.502,"Asia/Tokyo"],
  ["Sapporo",43.062,141.354,"Asia/Tokyo"],["Nagoya",35.181,136.906,"Asia/Tokyo"],["Fukuoka",33.59,130.402,"Asia/Tokyo"],
  ["Beijing",39.904,116.407,"Asia/Shanghai"],["Shanghai",31.23,121.47,"Asia/Shanghai"],
  ["Guangzhou",23.129,113.264,"Asia/Shanghai"],["Chengdu",30.573,104.067,"Asia/Shanghai"],["Wuhan",30.593,114.305,"Asia/Shanghai"],
  ["Xi'an",34.341,108.94,"Asia/Shanghai"],["Shenyang",41.806,123.431,"Asia/Shanghai"],
  ["Hong Kong",22.32,114.17,"Asia/Hong_Kong"],["Taipei",25.03,121.56,"Asia/Taipei"],
  ["Seoul",37.5665,126.978,"Asia/Seoul"],["Busan",35.18,129.075,"Asia/Seoul"],["Singapore",1.35,103.82,"Asia/Singapore"],
  ["London",51.51,-0.128,"Europe/London"],["Paris",48.857,2.352,"Europe/Paris"],["New York",40.713,-74.006,"America/New_York"],
  ["Chicago",41.878,-87.63,"America/Chicago"],["Los Angeles",34.052,-118.244,"America/Los_Angeles"],
  ["Toronto",43.653,-79.383,"America/Toronto"],["Vancouver",49.283,-123.121,"America/Vancouver"],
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
