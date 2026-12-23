"use client";

import { Icon, type IconName } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import type { ThemeKey } from "@/lib/types";

const items: { key: ThemeKey; icon: IconName }[] = [
  { key: "LOVE", icon: "heart" },
  { key: "PEOPLE", icon: "people" },
  { key: "WORK", icon: "briefcase" },
  { key: "SELF", icon: "user" },
];

/** 提问主题：再点一次取消选择。主题只改变提问和推荐的测评，不改变牌面。 */
export function ThemeChips({ value, onChange, labelId }: { value: ThemeKey | null; onChange: (v: ThemeKey | null) => void; labelId: string }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-4 gap-2.5">
      {items.map(({ key, icon }) => {
        const on = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(on ? null : key)}
            className={`glass flex min-h-20 min-w-0 px-0.5 py-2 [overflow-wrap:anywhere] flex-col items-center justify-center gap-1.5 rounded-[22px] text-[12px] min-[360px]:text-[13px] transition ${
              on ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : "border-white/35 bg-indigo-950/30 text-white"
            }`}
          >
            <Icon name={icon} size={24} />
            {t.themes[key]}
          </button>
        );
      })}
    </div>
  );
}
