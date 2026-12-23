import Image from "next/image";
import type { TarotCard } from "@/lib/types";

export function TarotCardFace({card,width=220}:{card:Pick<TarotCard,"number"|"roman"|"name"|"nameEn">;width?:number}){
  return <Image unoptimized src={`/deck/${card.number}.svg`} alt={`${card.roman} ${card.name}`}
    width={width} height={Math.round(width*1.6)} className="shrink-0 drop-shadow-[0_14px_24px_rgba(29,34,86,.24)]"/>;
}

export function TarotCardBack({width=220}:{width?:number}){
  return <Image unoptimized src="/deck/back.svg" alt="" width={width} height={Math.round(width*1.6)} className="shrink-0 drop-shadow-[0_10px_18px_rgba(10,14,50,.35)]"/>;
}
