"use client";

import { Icon, type IconName } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { Keywords } from "@/components/divination/Detail";
import type { Profile, ProfileDetail } from "@/lib/types";

const sections: { key: keyof Profile | Exclude<keyof ProfileDetail, "keywords">; icon: IconName }[] = [
  { key: "traits", icon: "sparkle" },
  { key: "communication", icon: "chat" },
  { key: "love", icon: "heart" },
  { key: "friends", icon: "people" },
  { key: "work", icon: "briefcase" },
  { key: "stress", icon: "cloud" },
  { key: "recharge", icon: "moon" },
  { key: "tip", icon: "pair" },
];

/** 十二星座和生命灵数共用的档案：关键词、性格倾向、沟通方式、三种关系里的样子、压力和恢复、相处提示 */
export function ProfileSections({ profile, detail }: { profile: Profile; detail: ProfileDetail }) {
  const { t } = useI18n();
  const texts = { ...detail, ...profile };
  return (
    <div className="flex w-full flex-col gap-3">
      <Keywords words={detail.keywords} />
      {sections.map(({ key, icon }) => (
        <section key={key} aria-labelledby={`profile-${key}`} className={`${key === "tip" ? "glass-strong" : "glass"} rounded-[22px] px-5 py-4`}>
          <h3 id={`profile-${key}`} className="flex items-center gap-2 text-[14px] font-semibold text-muted">
            <Icon name={icon} size={icon === "sparkle" ? 13 : 17} className="text-accent" />
            {t.divination.profile[key]}
          </h3>
          <p className="mt-1.5 text-[16px] leading-7">{texts[key]}</p>
        </section>
      ))}
    </div>
  );
}
