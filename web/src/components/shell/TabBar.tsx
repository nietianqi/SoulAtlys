"use client";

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
  const pathname = usePathname();
  const rest = pathname.replace(`/${locale}`, "") || "/";
  const tabs = all.filter((tab) => (tab.key === "talk" ? features.services : tab.key === "community" ? features.community : true));

  return (
    <nav
      aria-label="主导航"
      className="glass-strong fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[min(406px,calc(100%-24px))] -translate-x-1/2 items-stretch justify-around rounded-[28px] px-2 py-1.5"
    >
      {tabs.map((tab) => {
        const active = tab.path === "/" ? rest === "/" : rest.startsWith(tab.path);
        return (
          <Link
            key={tab.key}
            href={href(tab.path)}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] ${
              active ? "font-semibold text-tab" : "text-muted"
            }`}
          >
            <Icon name={tab.icon} size={23} fill={active && tab.key === "home" ? "currentColor" : "none"} />
            {t.tabs[tab.key]}
          </Link>
        );
      })}
    </nav>
  );
}
