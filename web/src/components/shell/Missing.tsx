import Link from "next/link";
import { Icon } from "@/components/icons";
import { locales, type Locale } from "@/i18n/config";
import { missing } from "@/i18n/missing";

const SHELL = "missing-page flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center";

function Words({ locale }: { locale: Locale }) {
  const c = missing[locale];
  const link = (path: string) => ({ href: `/${locale}${path}`, prefetch: false });
  return (
    <section lang={locale} className="flex w-full max-w-sm flex-col items-center gap-3">
      <span className="mb-1 grid size-16 place-items-center rounded-full bg-[var(--chip-on)] text-tab"><Icon name="moon" size={30} /></span>
      <h1 className="serif text-[24px] font-bold leading-9 text-balance [&:lang(ko)]:break-keep">{c.title}</h1>
      <p className="text-[15px] leading-7 text-muted text-balance [&:lang(ko)]:break-keep">{c.lead}</p>
      <Link {...link("")} className="btn-primary mt-4 w-full">{c.home}</Link>
      <div className="grid w-full grid-cols-2 gap-2.5">
        <Link {...link("/explore")} className="btn-ghost glass !px-3 !text-[15px]">{c.explore}</Link>
        <Link {...link("/library")} className="btn-ghost glass !px-3 !text-[15px]">{c.library}</Link>
      </div>
    </section>
  );
}

/** 找不到页面，已经知道是哪种语言 */
export const Missing = ({ locale }: { locale: Locale }) => <main className={SHELL}><Words locale={locale} /></main>;

/** 找不到页面，构建时还不知道是哪种语言：四种都写进网页，只显示和 <html lang> 一样的那一种（样式见 globals.css 的 any-language） */
export const MissingAnywhere = () => <main className={`${SHELL} any-language`}>{locales.map((l) => <Words key={l} locale={l} />)}</main>;
