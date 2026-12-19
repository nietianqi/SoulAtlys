"use client";

import { HelpResources } from "@/components/HelpResources";
import { TopBar } from "@/components/shell/TopBar";
import { useI18n } from "@/i18n/provider";

export default function HelpPage() {
  const { t } = useI18n();
  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.help.title} right={<span />} />
      <div className="flex flex-col gap-4 px-5 pb-10">
        <h2 className="serif text-[24px] font-bold">{t.help.notAlone}</h2>
        <HelpResources />
      </div>
    </main>
  );
}
