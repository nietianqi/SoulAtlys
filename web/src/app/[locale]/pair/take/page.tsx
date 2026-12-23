"use client";

import { PairTake } from "@/components/pair/Take";
import { useI18n } from "@/i18n/provider";
import { scratch, useBrowserValue } from "@/lib/hooks";
import { RELATIONS, type Relation } from "@/lib/pair";

/** 发起的人先答。关系在上一页选 */
export default function PairTakePage() {
  const { href } = useI18n();
  const picked = useBrowserValue(() => scratch.get<Relation>("pairRelation"));
  return <PairTake relation={RELATIONS.find((r) => r === picked) ?? "PARTNER"} back={href("/pair")} path="/pair/take" />;
}
