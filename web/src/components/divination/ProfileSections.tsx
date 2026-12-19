"use client";

import { Icon, type IconName } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import type { Profile } from "@/lib/types";

const sections: { key: keyof Profile; icon: IconName }[] = [
  { key: "traits", icon: "sparkle" },
  { key: "communication", icon: "chat" },
  { key: "stress", icon: "cloud" },
  { key: "tip", icon: "heart" },
];

/** 十二星座和生命灵数共用的四段档案：性格倾向、沟通方式、压力下的样子、相处提示 */
export function ProfileSections({ profile }: { profile: Profile }) {
  const { t } = useI18n();
  return (
    <div className="flex w-full flex-col gap-3">
      {sections.map(({ key, icon }) => (
        <section key={key} aria-labelledby={`profile-${key}`} className={`${key === "tip" ? "glass-strong" : "glass"} rounded-[22px] px-5 py-4`}>
          <h3 id={`profile-${key}`} className="flex items-center gap-2 text-[14px] font-semibold text-muted">
            <Icon name={icon} size={icon === "sparkle" ? 13 : 17} className="text-accent" />
            {t.divination.profile[key]}
          </h3>
          <p className="mt-1.5 text-[16px] leading-7">{profile[key]}</p>
        </section>
      ))}
    </div>
  );
}
