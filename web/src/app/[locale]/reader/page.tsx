"use client";

import Link from "next/link";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";
import { ReaderPanel } from "@/components/divination/ReaderPanel";
import { TopBar } from "@/components/shell/TopBar";
import { features } from "@/lib/stage";
import { useSession } from "@/lib/session";

export default function Reader(){
  const {locale,t,href} = useI18n();
  const {ready,user} = useSession();
  return <main className="min-h-dvh px-4">
    <TopBar title={discovery[locale].reader} backHref={href("/me")}/>
    {features.readerPilot && (ready ? user ? <ReaderPanel key={user.id}/> : <Link className="btn-primary" href={href("/login")}>{t.login.submit}</Link> : t.common.loading)}
  </main>;
}
