import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { stars } from "@/i18n/stars";
import { dateRange } from "@/i18n/zodiac";
import { SIGN_GLYPHS, SIGN_SLUGS } from "@/lib/zodiac";

/** 十二个星座的入口。skip 是当前所在的星座 */
export function SignGrid({ locale, skip }: { locale: Locale; skip?: number }) {
  return (
    <ul className="grid grid-cols-3 gap-2.5">
      {SIGN_SLUGS.map((slug, i) => {
        if (i === skip) return null;
        return (
          <li key={slug} className="flex">
            <Link href={`/${locale}/zodiac/${slug}`} className="glass flex w-full flex-col items-center gap-0.5 rounded-[20px] px-1 pb-3 pt-2.5 text-center">
              <span aria-hidden="true" className="serif text-[28px] leading-9 text-accent [font-variant-emoji:text]">{SIGN_GLYPHS[i]}</span>
              <span className="text-[15px] font-semibold">{stars[locale].signs[i]}</span>
              <span className="text-[12px] text-soft">{dateRange(i, locale, true)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
