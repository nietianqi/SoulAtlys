"use client";

import { Icon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";

/** 求助资源。具体机构、电话和时段须由运营核准后填写，此处保留 [方括号] 占位（BRD B10、PRD F13）。 */
export function HelpResources({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <section aria-label={t.help.title} className="flex flex-col gap-3">
      <p className="text-[15px] leading-7">{t.help.lead}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <a href="tel:119" className="glass-strong flex min-h-14 items-center justify-center rounded-2xl text-base font-semibold text-danger">
          {t.help.ambulance}
        </a>
        <a href="tel:110" className="glass-strong flex min-h-14 items-center justify-center rounded-2xl text-base font-semibold text-danger">
          {t.help.police}
        </a>
      </div>
      {!compact && <h2 className="mt-2 text-[15px] font-semibold">{t.help.hotlines}</h2>}
      <ul className="flex flex-col gap-2">
        {[1, 2].map((n) => (
          <li key={n} className="glass flex items-start gap-3 rounded-2xl px-4 py-3 text-sm leading-6 text-muted">
            <Icon name="lifebuoy" size={18} className="mt-1 shrink-0 text-accent" />
            {t.help.placeholder}
          </li>
        ))}
      </ul>
      <p className="text-xs leading-5 text-soft">{t.help.note}</p>
    </section>
  );
}
