"use client";
import {TopBar} from "@/components/shell/TopBar";
import {Growth} from "@/components/divination/Growth";
import {useI18n} from "@/i18n/provider";
import {growth} from "@/i18n/growth";

export default function Page(){
  const {locale,href}=useI18n();
  return <main className="min-h-dvh px-4">
    <TopBar title={growth[locale].title} backHref={href("/me")}/>
    <Growth/>
  </main>;
}
