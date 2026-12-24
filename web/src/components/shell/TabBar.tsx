"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { currentTheme, applyTheme, subscribeTheme } from "@/lib/theme";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { arrived } from "@/lib/adGuard";
import { features } from "@/lib/stage";

type Tab = { key: "home" | "explore" | "talk" | "community" | "me"; path: string; icon: IconName };

const all: Tab[] = [
  { key: "home", path: "/", icon: "home" },
  { key: "explore", path: "/explore", icon: "compass" },
  { key: "talk", path: "/talk", icon: "heart" },
  { key: "community", path: "/community", icon: "people" },
  { key: "me", path: "/me", icon: "user" },
];

/** 二级页属于哪个标签。倾诉、社区的二级页路径本来就带前缀，不用列 */
const sections: Partial<Record<Tab["key"], RegExp>> = {
  explore: /^\/(ask|tarot|lenormand|lot|answer-book|wheel|zodiac|sky|numerology|match|love|japan|pair|outlook|astro-dice|chart|reader|quiz|library)(\/|$)/,
  me: /^\/(my-growth|pause|portrait|recap|plan|journal|bookings|notifications|password|privacy|growth|terms|privacy-policy)(\/|$)/,
};

/** 正在填写或进行中的页面不显示导航，免得误点离开丢了内容 */
const focused = /^\/(login|ask(?!\/)|ops|work|journal\/new|community\/new|quiz\/[^/]+\/take|pair\/(take|invite)|talk\/(book|pay|room)|privacy\/close)(\/|$)/;

/** 点下去还没换页时，先把高亮移到点的标签上（样式见 globals.css 的 data-pending） */
function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span data-pending hidden /> : null;
}

/**
 * 全站导航。手机上是底栏，只在五个主页面显示；电脑端是左侧栏，二级页也保留（样式见 globals.css 的 app-nav）。
 * M1 只有首页、探索、我的；倾诉咨询 M2 显示，社区 M3 显示。
 */
export function TabBar() {
  const { t, href, locale } = useI18n();
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "moon" as const);
  const next = theme === "moon" ? "night" : "moon";
  const pathname = usePathname();
  const rest = pathname.replace(`/${locale}`, "") || "/";
  // 点标签回到某个主页面时，回到上次看的位置
  const places = useRef(new Map<string, number>());
  const tapped = useRef<string | null>(null);

  useLayoutEffect(() => {
    arrived(pathname);
    if (tapped.current === pathname) window.scrollTo(0, places.current.get(pathname) ?? 0);
    tapped.current = null;
    const seen = places.current;
    const remember = () => seen.set(pathname, window.scrollY);
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [pathname]);

  const tabs = all.filter((tab) => (tab.key === "talk" ? features.services : tab.key === "community" ? features.community : true));

  if (focused.test(rest)) return null;

  return (
    <nav aria-label="SoulAtlys" className="app-nav" data-main={all.some((tab) => tab.path === rest) || undefined}>
      <Link href={href("/")} className="rail-brand serif"><Icon name="sparkle" size={21}/>SoulAtlys</Link>
      {tabs.map((tab) => {
        const active = rest === tab.path || (tab.path !== "/" && rest.startsWith(tab.path + "/")) || !!sections[tab.key]?.test(rest);
        return (
          <Link
            key={tab.key}
            href={href(tab.path)}
            // 主页面都是静态的，提前整页取好，点下去就换。滚动位置由上面管
            prefetch
            scroll={false}
            onClick={() => {
              if (rest === tab.path) window.scrollTo({ top: 0, behavior: "smooth" });
              else tapped.current = href(tab.path);
            }}
            aria-current={active ? (rest === tab.path ? "page" : "true") : undefined}
            className={`app-destination ${
              active ? "font-semibold text-tab" : "text-muted"
            }`}
          >
            <Icon name={tab.icon} size={23} fill={active && tab.key === "home" ? "currentColor" : "none"} />
            {t.tabs[tab.key]}
            <Pending />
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
