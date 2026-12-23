"use client";

import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { FlipCard } from "@/components/divination/fx/FlipCard";
import { Curtain, Ritual, SHUFFLE } from "@/components/divination/fx/Shuffle";
import { discovery } from "@/i18n/discovery";
import { scenes as asks } from "@/i18n/scenes";
import { SCENES } from "@/lib/matter";
import { useI18n } from "@/i18n/provider";
import { TopBar } from "@/components/shell/TopBar";
import { ResultExits } from "@/components/divination/ResultExits";
import { TarotCardBack, TarotCardFace } from "@/components/tarot/TarotCardFace";
import { loadCard, markFresh, sleep, useFresh } from "@/lib/fresh";
import { features } from "@/lib/stage";
import { scratch } from "@/lib/hooks";
import { api } from "@/lib/api";
import { useDayApi } from "@/lib/dayApi";
import type { DailyCard } from "@/lib/types";

const reading = {
  "zh-Hans": ["与每日一牌共用今天的牌。切换场景只改变解读，不会重新抽牌。","围绕「@」，我可以怎样表达好感，给对方留出选择？","最近哪个相处细节让我想到「@」？","从「@」出发，我想让对方理解什么需要？","想到「@」，我想把哪些精力留给自己？","已选中，请长按复制"],
  ja: ["今日の一枚と共通です。場面を変えてもカードは変わりません。","「@」を意識し、相手の選択を尊重して好意をどう伝える？","最近の二人のどんな場面が「@」を思わせる？","「@」から考えて、何をわかってほしい？","「@」をヒントに自分のために何を取り戻す？","選択した文を長押ししてコピー"],
  en: ["Uses your daily card. Changing the situation changes the reflection only.","With “@” in mind, how could I express interest without pressure?","Which recent moment together reminds me of “@”?","What need does “@” help me put into words?","What could “@” help me reclaim for myself?","Press and hold the selection to copy"],
  ko: ["오늘의 카드와 같아요. 상황을 바꿔도 카드는 그대로예요.","‘@’을 생각하며 상대의 선택을 존중하고 호감을 표현하려면?","최근 함께한 어떤 순간이 ‘@’을 떠올리게 하나요?","‘@’을 통해 어떤 바람을 말하고 싶나요?","‘@’을 떠올리며 나를 위해 무엇을 되찾고 싶나요?","선택한 문장을 길게 눌러 복사하세요"],
};

export default function Page() {
  const {locale,href,t} = useI18n();
  const d = discovery[locale];
  const words = reading[locale];
  const [scene,choose] = useState(0);
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(false);
  const prompt = useRef<HTMLHeadingElement>(null);
  const today = useDayApi<DailyCard>(features.divinationBatch2 ? "/tarot/daily?theme=LOVE" : null,locale);
  const reduce = useReducedMotion();
  const fresh = useFresh(today.data?.date);
  if (!features.divinationBatch2) return <Link href={href("/explore#tarot")}>{t.draw.title}</Link>;
  const card = today.data?.card;
  const question = card ? words[scene+1].replace("@",card.keyword) : d.questions[scene];
  async function draw(){
    if (busy || today.error?.code!=="NOT_DRAWN") return;
    setBusy(true);
    setStatus("");
    setFailed(false);
    try {
      const [result] = await Promise.all([api<DailyCard>("/tarot/daily",{method:"POST",body:{theme:"LOVE"},locale}),!reduce&&sleep(SHUFFLE)]);
      if (!reduce) { await loadCard(result.card.number); markFresh(result.date); }
      today.setData(result);
    } catch {
      setFailed(true);
      today.reload();
    } finally {setBusy(false);}
  }
  async function copy(){
    try { await navigator.clipboard.writeText(question); setStatus(d.copied); }
    catch {
      const selection = window.getSelection();
      if (!selection || !prompt.current) return setStatus(t.common.error);
      selection.selectAllChildren(prompt.current);
      setStatus(words[5]);
    }
  }
  return <main className="relative min-h-dvh overflow-x-clip pb-10">
    {busy && !reduce && <Ritual label={t.lenormand.drawing}/>}
    {fresh && <Curtain/>}
    <TopBar title={d.love} backHref={href("/explore#tarot")}/>
    <div className="flex flex-col gap-4 px-4">
      <div className="grid grid-cols-2 gap-2">{d.scenes.map((name,i)=>
        <button key={name} disabled={busy} className="glass min-h-11 rounded-full aria-pressed:text-tab aria-pressed:ring-1" aria-pressed={scene===i} onClick={()=>{choose(i);setStatus("");}}>{name}</button>)}</div>
      <section className="glass rounded-[28px] p-5" aria-live="polite">
        <p className="text-xs leading-5 text-muted">{words[0]}</p>
        {card && <div className="my-4 flex items-center gap-4">
          <FlipCard key={today.data?.date} open live={fresh} delay={.45} sparks="!w-[250px]" front={<TarotCardFace card={card} width={92}/>} back={<TarotCardBack width={92}/>}/>
          <div><p className="text-sm text-tab">{today.data?.date} · {card.keyword}</p>
            <h2 className="serif my-1 text-xl">{card.name}</h2><p className="text-sm leading-6">{card.meaning}</p></div>
        </div>}
        {today.data?.reading && <p className="leading-7">{today.data.reading}</p>}
        <h2 ref={prompt} className="serif my-4 select-text text-xl leading-relaxed">{question}</h2>
        <p className="mb-4 leading-7">{d.steps[scene]}</p>
        {today.loading || busy ? <p>{t.common.loading}</p> : today.error?.code==="NOT_DRAWN" ?
          <button className="btn-primary w-full" onClick={draw}>{t.draw.start} · {d.scenes[scene]}</button> :
          today.error ? <button className="btn-ghost glass" onClick={today.reload}>{t.common.retry}</button> :
          card && <Link className="btn-primary" href={href("/tarot/daily/result")} onClick={()=>{scratch.set("dailyTheme","LOVE");scratch.remove("readingFocus")}}>{t.draw.view}</Link>}
        {failed&&!card&&<p role="alert">{t.common.error}</p>}
        <Link className="btn-ghost glass mt-3 w-full" href={href("/ask?scene="+SCENES[scene])}>{asks[locale].bridgeGo}</Link>
        <button className="mt-3 min-h-11 text-sm text-tab" onClick={copy}>{d.copy}</button> <span role="status">{status}</span>
      </section>
      <div className="grid grid-cols-2 gap-2">{[["/lot?love=1",d.koi],["/match",t.match.title]].map(([path,name])=>
        <Link key={path} className="btn-ghost glass" href={href(path.startsWith("/lot") ? path+"&scene="+scene : path)}>{name}</Link>)}</div>
      <ResultExits recommendation={today.data?.recommendation??null} journal={{kind:"LOVE_PROMPT",label:[d.love,d.scenes[scene],card?.name].filter(Boolean).join(" · "),prompt:question}} />
      <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
    </div>
  </main>;
}
