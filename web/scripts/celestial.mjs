// Original "Island at dusk" deck. Rebuild with node scripts/celestial.mjs from web/.
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
const deck=JSON.parse(readFileSync("../server/src/main/resources/content/en/tarot.json","utf8"));
const out="public/deck";
mkdirSync(out,{recursive:true});
const gold="#ffdfa0", ink="#121839",light="#fff9d8";
const palettes=[["211638","ae4855","ffc27a"],["091833","246c91","89ebd4"],["101534","50599e","f0c4ed"],["142737","358274","f9d77f"],["1b1540","795ea9","ffc6a7"]];
const run=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const path=(d,fill=gold,stroke="none",width=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const ring=(x,y,r,fill="none",stroke=gold)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`;
const at=(object,x,y,scale=1,spin=0)=>`<g transform="translate(${x} ${y}) rotate(${spin}) scale(${scale})">${object}</g>`;
const star=path("M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12",light);
const sun=ring(0,0,27,"url(#g)")+run(24,i=>at(path("M-1.6-31L0-"+(i%2?40:51)+"L1.6-31Z"),0,0,1,i*15));
const moon=path("M22-35A42 42 0 1 0 40 18A36 36 0 0 1 22-35Z","url(#g)")+at(star,16,-7,1.1);
const gem=path("M0-30L17 0L0 30L-17 0Z","url(#g)",light)+path("M0-30L0 30L-17 0Z","#a9684e");
const leaf=path("M0 0Q-18-3-20-27Q0-22 0 0Z","url(#g)")+path("M0 0L-17-23","none","#875749");
const crown=path("M-34-16L-14 0L0-27L14 0L34-16L24 18H-24Z","url(#g)",light)+at(gem,0,3,.35);
const wings=run(2,k=>`<g transform="scale(${k?-1:1} 1)">`+run(6,i=>at(path("M0 0Q32-6 84-74Q68-3 0 0Z","url(#g)",ink),0,0,1-i*.066,i*10))+"</g>");
const suit=[
  path("M-5 63L-4-47L0-64L5-47L4 63Z","url(#g)",light)+at(leaf,-1,-4)+at(leaf,0,-27,1,88)+at(gem,0,-48,.34),
  path("M-42-40H42Q42 4 5 12V39L26 49H-26L-5 39V12Q-42 4-42-40Z","url(#g)",light)+path("M-34-33H34Q0-18-34-33Z",ink)+at(gem,0,-12,.46),
  path("M0-73L11-41L6 21H-6L-11-41Z",light,gold)+path("M0-73L11-41L6 21H0Z","#8ca8c7")+path("M-34 29L-28 16L0 22L28 16L34 29L5 27V54H-5V27Z","url(#g)")+ring(0,59,7,gold),
  ring(0,0,43,"url(#g)")+ring(0,0,36,ink)+path("M0-31L18 25L-29-9H29L-18 25Z","none",gold,4)+ring(0,0,32)];
const portal=path("M-55 78V-8A55 55 0 0 1 55-8V78Z",ink,gold,3)+path("M-44 78V-8A44 44 0 0 1 44-8V78","none",gold);
const figure=path("M-38 74Q-22 48-23-4Q-22-44 0-45Q24-39 23-4Q26 48 38 74Q0 64-38 74Z","url(#robe)",gold,1.5)+
  path("M-16-22Q0-45 16-22Q19 7 0 10Q-16 7-16-22","url(#g)")+path("M-21 0L0 35L21 0M-17 65L0 35L17 65","none",gold,2)+at(star,0,33,.9);
const rose=run(10,i=>at(leaf,0,0,1.33,i*36))+ring(0,0,11,ink)+at(star,0,0,.72);
const wheel=ring(0,0,61,ink)+ring(0,0,54)+run(8,i=>at(gem,0,0,.88,i*45))+run(8,i=>at(star,46*Math.cos(i*Math.PI/4),46*Math.sin(i*Math.PI/4),.55))+ring(0,0,13,gold);
const boat=path("M-73 21Q0 38 73 21L46 45H-40ZM0-70V17H-53ZM7-57Q48-16 51 16H7Z","url(#g)",light);
const tower=path("M-37 70L-26-37H26L37 70Z",ink,gold,2)+run(3,i=>at(path("M-5 0V-10Q0-25 5-10V0Z"),0,i*26-5));
const majors=[
 at(figure,-18,5,.85,-9)+at(suit[0],21,10,.99,12)+at(rose,39,-39,.42),
 figure+at(suit[0],38,-12,.92,20)+path("M0-67C-51-100-51-34 0-67C51-100 51-34 0-67","none",gold,4),
 portal+at(figure,0,16,.82)+at(moon,0,-41,.55),
 figure+at(crown,0,-51)+at(rose,-33,34,.6)+at(rose,35,32,.67),
 portal+at(figure,0,10,.95)+at(crown,0,-40,.8)+at(suit[2],39,10,.8),
 at(figure,0,8)+at(crown,0,-37,.8)+run(2,i=>at(suit[0],i?44:-44,4,.9)),
 at(figure,-30,18,.77,5)+at(figure,30,18,.77,-5)+at(wings,0,-32,.72)+at(rose,0,-34,.53),
 at(boat,0,-8)+at(wheel,-38,45,.45)+at(wheel,38,45,.45),
 at(rose,0,-4,1.85)+path("M-33-17L-15-9L0-17L15-9L33-17L22 16L0 36L-22 16Z",ink,gold,2)+at(gem,0,8,.46),
 at(figure,12,0)+at(suit[0],-42,10)+at(star,-42,-25,1.7),
 wheel,
 at(suit[2],0,0,1.05)+path("M-61-21H61M-48-21L-70 24H-26ZM48-21L26 24H70Z","none",gold,3)+run(2,i=>at(suit[1],i?48:-48,35,.3)),
 at(figure,0,0,.88,180)+path("M-60-66H60","none",gold,6)+at(star,0,61),
 at(suit[2],0,0,1,37)+at(suit[2],0,0,1,-37)+at(rose,0,0),
 at(wings,0,0)+at(suit[1],-28,-6,.58,38)+at(suit[1],23,35,.59),
 at(moon,0,-33,1,260)+at(wings,0,0,.93,180)+at(gem,0,0,1.3),
 tower+at(crown,-25,-67,.8,-29)+path("M54-92L-7-22H15L-20 34L48-36H23Z",light),
 at(star,0,-4,5)+at(star,0,-4,3,45)+run(7,i=>at(star,66*Math.sin(i*6.283/7),66*Math.cos(i*6.283/7),.84)),
 at(moon,0,-22,1.11)+at(tower,-54,51,.46)+at(tower,54,51,.46),
 at(sun,0,-12,1.47)+at(rose,0,64,.65),
 at(wings,0,0,1.06)+at(suit[1],0,16,1.04,180)+at(star,0,-54),
 run(14,i=>at(leaf,62*Math.cos(i*.449),78*Math.sin(i*.449),.9,120+i*360/14))+at(figure,0,0,.88)
];
function minor(s,n){
 const icon=suit[s];
 if(n>10) return [at(figure,0,0,.85)+at(icon,37,6,.57),at(wings,0,0)+figure+at(icon,33,-4,.78,26),
 portal+at(figure,0,14,.86)+at(crown,0,-34,.7)+at(icon,0,39,.55),
 at(sun,0,-22,1.4)+figure+at(crown,0,-49)+at(icon,44,9,.74)][n-11];
 if(n===1) return at(wings,0,14)+at(icon,0,0,1.09);
 const rows=[[],[],[2],[1,2],[2,2],[2,1,2],[2,2,2],[2,3,2],[3,2,3],[3,3,3],[3,2,2,3]][n];
 return rows.map((count,i)=>run(count,k=>at(icon,(k-(count-1)/2)*(count===2?77:51),(i-(rows.length-1)/2)*Math.min(77,130/(rows.length-1)),(s%2?.57:.465)*(rows.length===4?.71:1),s===0?(k-(count-1)/2)*15:0))).join("");
}
for(const card of deck) {
 const id=card.number,s=id<22?id%5:Math.floor((id-22)/14);
 let seed=7741+id*677;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const [a,b,c]=palettes[s];
 const ridge=(y,amp)=>"M0 "+y+run(14,i=>`L${i*20} ${Math.round(y-random()*amp)}`)+"V410H0Z";
 const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 400" width="500" height="800">
 <title>${card.nameEn}</title><defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#${a}"/><stop offset=".55" stop-color="#${b}"/><stop offset=".78" stop-color="#${c}"/><stop offset="1" stop-color="#${a}"/></linearGradient>
 <linearGradient id="robe"><stop stop-color="#${a}"/><stop offset=".6" stop-color="#${b}"/><stop offset="1" stop-color="#${a}"/></linearGradient>
 <linearGradient id="g" x2="1" y2=".5"><stop stop-color="#a36540"/><stop offset=".42" stop-color="#fff8d3"/><stop offset=".72" stop-color="#f4bd66"/><stop offset="1" stop-color="#fff5be"/></linearGradient>
 <clipPath id="clip"><rect x="10" y="10" width="230" height="380" rx="14"/></clipPath></defs>
 <rect x="2" y="2" width="246" height="396" rx="20" fill="#111632" stroke="url(#g)" stroke-width="4"/>
 <g clip-path="url(#clip)"><rect width="250" height="400" fill="url(#sky)"/>
 ${run(73,()=>ring(Math.floor(random()*250),Math.floor(random()*290),random()>.86?1.25:.56,light,"none"))}
 ${run(7,()=>at(star,Math.round(24+random()*200),Math.round(34+random()*210),.27+random()*.38))}
 ${ring(125,171,104)+ring(125,171,98)+run(48,i=>at(path("M-1-99L0-103L1-99Z"),125,171,1,i*7.5))}
 ${at(id<22?majors[id]:minor(s,(id-22)%14+1),125,170)}
 ${path(ridge(308,57),"#"+b)+path(ridge(322,43),"#"+a)}
 ${path("M0 313H250V400H0Z","url(#robe)")}
 ${run(36,i=>at(path("M0 0h"+Math.round(2+random()*26),"none",i%4?gold:light,.75),Math.round(125+(random()-.5)*(24+i*2)-10),314+i))}
 ${run(2,k=>`<g transform="translate(${k?250:0} 0) scale(${k?-1:1} 1)">`+path("M0 309Q53 348 133 363H0Z",ink)+run(8,i=>at(path("M0-53L-8-24L-4-25L-13-10L-7-12L-17 1H17L7-12L13-10L4-25L8-24Z",ink),i*10,324+i*5,.28+random()*(10-i)/7))+"</g>")}
 <rect y="357" width="250" height="43" fill="#101632"/>
 </g><rect x="10" y="10" width="230" height="380" rx="14" stroke="url(#g)" fill="none" stroke-width="2"/>
 ${run(2,i=>at(leaf,i?217:33,39,1.11,i?83:0))}
 ${at(star,125,298,1.22)}
 <g text-anchor="middle" fill="#ffe4ae" font-family="Georgia,serif"><text x="125" y="45" font-size="21" letter-spacing="2">${card.roman}</text><text x="125" y="379" font-size="${card.nameEn.length>17?12:14}" letter-spacing="1.3">${card.nameEn.toUpperCase()}</text></g></svg>`;
 writeFileSync(out+"/"+id+".svg",art);
}
