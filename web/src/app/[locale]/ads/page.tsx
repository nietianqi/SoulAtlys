"use client";

import { LegalLinks } from "@/components/legal/LegalLinks";
import { TopBar } from "@/components/shell/TopBar";
import { ads } from "@/i18n/ads";
import { useI18n } from "@/i18n/provider";

const LINKS = [
  "https://policies.google.com/technologies/partner-sites",
  "https://www.google.com/settings/ads",
  "https://www.aboutads.info",
];

/** 广告与隐私。AdSense 要求公开说明 Cookie、第三方供应商和怎么拒绝，不登录也要能看 */
export default function AdsPage() {
  const { href, locale } = useI18n();
  const c = ads[locale];
  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={c.title} backHref={href("/explore")} />
      <div className="flex flex-col gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {c.parts.map(([title, ...lines]) => (
          <section key={title} className="glass flex flex-col gap-2 rounded-[22px] p-5">
            <h2 className="serif text-[18px] font-semibold">{title}</h2>
            {lines.map((line) => <p key={line} className="text-[14px] leading-7 text-muted">{line}</p>)}
          </section>
        ))}
        <ul className="flex flex-col">
          {LINKS.map((url, i) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-[14px] text-tab underline">{c.links[i]} ↗</a>
            </li>
          ))}
        </ul>
        <LegalLinks />
      </div>
    </main>
  );
}
