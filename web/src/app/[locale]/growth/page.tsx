"use client";
import {TopBar} from "@/components/shell/TopBar";
import {Growth} from "@/components/divination/Growth";
import {Purchases} from "@/components/unlock/Purchases";
import {useSession} from "@/lib/session";
import {useI18n} from "@/i18n/provider";
import {growth} from "@/i18n/growth";

export default function Page(){
  const {locale,href}=useI18n();
  const {ready,user}=useSession();
  return <main className="min-h-dvh px-4 pb-10">
    <TopBar title={growth[locale].title} backHref={href("/me")}/>
    <Growth/>
    {ready && <Purchases key={user?.id ?? "guest"} user={!!user}/>}
  </main>;
}
