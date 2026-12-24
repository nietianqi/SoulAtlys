import Link from "next/link";
import { sharedSpreads } from "@/content/spreads";
import type { Locale } from "@/i18n/config";
import { tarotCards } from "@/i18n/tarotCards";
import { spreadGuide, SPREADS } from "@/lib/tarotCards";

/** 12 种牌阵的说明页入口。skip 是当前所在的牌阵 */
export function SpreadGuides({ locale, skip }: { locale: Locale; skip?: string }) {
  const c = tarotCards[locale];
  return (
    <section aria-labelledby="spreads" className="flex w-full flex-col gap-2.5">
      <h2 id="spreads" className="serif px-1 text-lg font-semibold">{skip ? c.others : c.spreads}</h2>
      {!skip && <p className="px-1 text-[14px] leading-6 text-muted">{c.spreadsLead}</p>}
      <ul className="grid grid-cols-2 gap-2.5">
        {SPREADS.filter((s) => s.code !== skip).map(({ code, size }) => (
          <li key={code} className="flex">
            <Link href={`/${locale}${spreadGuide(code)}`} className="glass flex min-h-14 w-full flex-col justify-center rounded-[20px] px-4 py-2.5">
              <span className="text-[14px] font-semibold leading-5 [overflow-wrap:anywhere]">{sharedSpreads[locale].spreads[code].title}</span>
              <span className="text-[12px] text-muted">{c.count.replace("{n}", String(size))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
