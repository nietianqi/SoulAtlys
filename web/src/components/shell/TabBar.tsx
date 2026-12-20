"use client";

import { useSyncExternalStore } from "react";
import { currentTheme, applyTheme, subscribeTheme } from "@/lib/theme";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { features } from "@/lib/stage";

type Tab = { key: "home" | "explore" | "talk" | "community" | "me"; path: string; icon: IconName };

const all: Tab[] = [
  { key: "home", path: "/", icon: "home" },
  { key: "explore", path: "/explore", icon: "compass" },
  { key: "talk", path: "/talk", icon: "heart" },
  { key: "community", path: "/community", icon: "people" },
  { key: "me", path: "/me", icon: "user" },
];

/** 底部导航。M1 只有首页、探索、我的；倾诉咨询 M2 显示，社区 M3 显示。 */
export function TabBar() {
  const { t, href, locale } = useI18n();
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "moon" as const);
  const next = theme === "moon" ? "night" : "moon";
  const pathname = usePathname();
  const rest = pathname.replace(`/${locale}`, "") || "/";
  const tabs = all.filter((tab) => (tab.key === "talk" ? features.services : tab.key === "community" ? features.community : true));

  return (
    <nav
      aria-label="SoulAtlys"
      className="app-nav"
    >
      <Link href={href("/")} className="rail-brand serif"><Icon name="sparkle" size={21}/>SoulAtlys</Link>
      {tabs.map((tab) => {
        const active = tab.path === "/" ? rest === "/" : rest.startsWith(tab.path);
        return (
          <Link
            key={tab.key}
            href={href(tab.path)}
            aria-current={active ? "page" : undefined}
            className={`app-destination ${
              active ? "font-semibold text-tab" : "text-muted"
            }`}
          >
            <Icon name={tab.icon} size={23} fill={active && tab.key === "home" ? "currentColor" : "none"} />
            {t.tabs[tab.key]}
          </Link>
        );
      })}
      <div className="rail-actions">
        <button onClick={()=>applyTheme(next)}><Icon name={next==="night"?"moon":"sparkle"} size={19}/>{t.me[next]}</button>
        <Link href={href("/help")}><Icon name="lifebuoy" size={19}/>{t.common.help}</Link>
      </div>
    </nav>
  );
}
