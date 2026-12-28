import { useDayApi } from "@/lib/dayApi";
import Link from "next/link";
import { ThemedArt } from "@/components/art/ThemedArt";
import { Arrow, Icon, type IconName } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { discovery } from "@/i18n/discovery";
import { scenes as asks } from "@/i18n/scenes";
import { spreads } from "@/i18n/spreads";
import { scratch } from "@/lib/hooks";
import type { DailyCard } from "@/lib/types";
import { features } from "@/lib/stage";
import styles from "./Divination.module.css";

export type Game = { path: string; title: string; desc: string; freq: string; art?: "icon-tarot"; icon?: IconName };

const copy = {
  "zh-Hans": ["今日指引", "静下心来，为今天抽一张牌", "热门占卜", "恋爱与缘分", "星座与命盘", "更多玩法", "我的塔罗", "塔罗牌阵", "星座运势", "御神签", "塔罗图鉴", "十二星座"],
  ja: ["今日のヒント", "心を静めて、今日の一枚を", "人気の占い", "恋愛とご縁", "星とホロスコープ", "もっと楽しむ", "マイタロット", "タロットスプレッド", "星座占い", "おみくじ", "タロット図鑑", "12星座"],
  en: ["Daily insight", "Take a breath and draw a card", "Popular readings", "Love & connection", "Astrology", "More to try", "My tarot", "Tarot spreads", "Horoscope", "Fortune slip", "Card guide", "Zodiac signs"],
  ko: ["오늘의 힌트", "마음을 가라앉히고 한 장을 뽑아 보세요", "인기 운세", "사랑과 인연", "별자리와 차트", "더 둘러보기", "나의 타로", "타로 스프레드", "별자리 운세", "오미쿠지", "타로 도감", "별자리"],
};
const themes = [["LOVE","heart"],["PEOPLE","people"],["WORK","briefcase"],["SELF","user"]] as const;

function Ornament({ lot = false }: { lot?: boolean }) {
  return <svg viewBox="0 0 100 90" aria-hidden="true" className={styles.art}>
    <defs>
      <linearGradient id={lot ? "slip" : "sky"} x2="1" y2=".3">
        <stop stopColor={lot ? "#983e58" : "#313978"}/><stop offset=".5" stopColor={lot ? "#ff9884" : "#898bea"}/><stop offset="1" stopColor={lot ? "#9b3647" : "#202859"}/>
      </linearGradient>
    </defs>
    {lot ? <g transform="rotate(12 50 45)" stroke="#9a5736">
      {[-19,-6,10,21].map((a,i)=><rect key={a} x="47" y={6+i%2*6} width="6" height="45" rx="1" fill="#ffe5ae" transform={`rotate(${a} 50 55)`}/>)}
      <path d="M28 31Q50 37 72 31L69 76Q50 83 31 76Z" fill="url(#slip)"/>
      <path d="M28 34Q50 40 72 34M31 72Q50 78 69 72" stroke="#ffdf93" strokeWidth="4"/>
      <rect x="40" y="40" width="20" height="30" rx="2" fill="#fff3d9"/>
      <text x="50" y="60" fontSize="14" textAnchor="middle" fill="#ae374c" stroke="none">吉</text>
    </g> : <g stroke="#ffdda0" fill="none">
      <circle cx="50" cy="45" r="36" fill="url(#sky)" strokeWidth="2"/>
      <circle cx="50" cy="45" r="32" strokeDasharray="1 3.19" strokeWidth="4"/>
      <circle cx="50" cy="45" r="25"/>
      {Array.from({length:12},(_,i)=><path key={i} transform={`rotate(${i*30} 50 45)`} d="M50 10V20L54 32 50 38 46 32 50 20" strokeWidth=".9"/>)}
      <circle cx="50" cy="45" r="8" fill="#fff2c6"/>
      <ellipse cx="50" cy="45" rx="47" ry="14" transform="rotate(-27 50 45)"/>
    </g>}
  </svg>;
}

export function Divination({games}: {games:Game[]}) {
  const {t,href,locale}=useI18n();
  const [daily,hint,hot,love,astro,more,mine,spread,forecast,lot,guide,zodiac]=copy[locale];
  const d=discovery[locale];
  const today=useDayApi<DailyCard>("/tarot/daily",locale).data;
  const game=(path:string)=>games.find(g=>g.path===path);
  const tile=(path:string)=>{
    const g=game(path);
    return g && <Link key={path} className={styles.tile} href={href(path)}>
      <Icon name={g.icon ?? "cards"} size={23}/><span>{g.title}</span>
    </Link>;
  };
  const popular=[
    {path:features.membership?"/tarot/spread":"/tarot/guide",title:features.membership?spread:guide},
    {path:"/outlook",title:forecast},
    features.divinationBatch2?{path:"/lot",title:lot}:{path:"/zodiac",title:zodiac},
  ];
  return <div className={styles.root}>
    <Link className={styles.hero} href={href(today?"/tarot/daily/result":"/tarot/daily")}>
      <ThemedArt name="hero-lake" width={680} height={144} blend={false} className={styles.lake} priority/>
      <ThemedArt name="hero-moon" width={300} height={280} blend={false} className={styles.moon} priority/>
      <div className={styles.intro}>
        <span>✦　{daily}</span>
        <h2>{today?.card.name ?? t.draw.title}</h2>
        <p>{today?.question ?? hint}</p>
        <strong>{today?t.draw.view:t.draw.start}<Icon name="chevronRight" size={15}/></strong>
      </div>
    </Link>
    <Link href={href("/ask")} className="glass-strong flex min-h-16 items-center gap-3 rounded-[22px] px-5 py-3">
      <Icon name="chat" size={24} className="shrink-0 text-tab"/>
      <span className="flex min-w-0 flex-1 flex-col"><b className="serif text-[17px]">{asks[locale].title}</b><small>{asks[locale].sub}</small></span>
      <Icon name="chevronRight" size={18} className="shrink-0"/>
    </Link>
    <section>
      <h2>{hot}</h2>
      <div className={styles.trio}>
        {popular.map(({path,title},i)=><Link key={path} href={href(path)}>
          {i===0?<ThemedArt name="icon-tarot" priority width={98} height={90} className={styles.art}/>:i===2&&path==="/zodiac"?<Icon name="orbit" size={54}/>:<Ornament lot={i===2}/>}
          <b>{title}</b>
          <small>{i===1?d.periods.join(" · "):i===0&&features.membership?spreads[locale].short:game(path)?.freq}</small>
        </Link>)}
      </div>
    </section>
    <section>
      <h2>{t.draw.ask}</h2>
      <div className={styles.themes}>
        {themes.map(([key,icon])=><Link key={key} href={href("/tarot/daily")} onClick={()=>scratch.set("dailyTheme",key)}>
          <Icon name={icon} size={18}/>{t.themes[key]}
        </Link>)}
      </div>
    </section>
    {features.divinationBatch2&&<section>
      <h2>{love}</h2>
      <Link href={href("/love")} className={styles.love}>
        <div><b>{d.love}<Arrow /></b><p>{d.scenes.join(" · ")}</p></div>
        <span aria-hidden="true">✦</span>
      </Link>
      <div className={styles.pair}>{tile("/match")}{tile("/lot?love=1")}</div>
    </section>}
    <section>
      <h2>{astro}</h2>
      <div className={styles.chart}>
        <Link href={href("/chart")}><Icon name="orbit" size={56}/><b>{d.chart}</b><small>{t.explore.unlimited}</small></Link>
        {tile(features.divinationBatch2?"/zodiac":"/outlook")}{tile("/astro-dice")}
        {tile("/sky")}{tile("/sky/retrograde")}
      </div>
    </section>
    <section>
      <h2>{more}</h2>
      <div className={styles.tools}>{["/lenormand","/numerology","/answer-book","/wheel"].map(tile)}</div>
    </section>
    <section>
      <h2>{mine}</h2>
      <div className={styles.pair}>{features.membership&&tile("/tarot/guide")}{tile("/tarot/calendar")}{features.membership&&tile("/tarot/spread/history")}</div>
    </section>
    <p className="px-1 text-xs leading-5 text-muted">{t.explore.tarotNote}</p>
  </div>;
}
