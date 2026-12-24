import type { Locale } from "@/i18n/config";
import { skyCopy } from "@/i18n/sky";
import { ZoneNote } from "./When";

/** 时间怎么算的、按哪个时区显示，哪些是天文、哪些是占星的说法。三个天象页共用 */
export function Method({ locale }: { locale: Locale }) {
  const c = skyCopy[locale];
  return (
    <section aria-labelledby="method" className="flex flex-col gap-1.5 px-1 text-[13px] leading-6 text-muted">
      <h2 id="method" className="text-[14px] font-semibold">{c.method}</h2>
      <p>{c.methodText}</p>
      <p><ZoneNote text={c.zone} /> {c.fun}</p>
    </section>
  );
}
