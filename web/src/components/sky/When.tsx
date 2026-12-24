"use client";

import { Fragment, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { useBrowserValue } from "@/lib/hooks";

/** 网页先按这个时区写好，搜索引擎看到的就是它；打开以后换成访问的人自己的时区 */
const HOME: Record<Locale, string> = { "zh-Hans": "Asia/Shanghai", ja: "Asia/Tokyo", ko: "Asia/Seoul", en: "UTC" };

function ownZone(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone ?? null;
  } catch {
    return null; // 有的浏览器给不出能用的时区
  }
}

function useZone(): string {
  const { locale } = useI18n();
  return useBrowserValue(ownZone) ?? HOME[locale];
}

const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** 现在的时间，精确到分钟。生成网页时用 made；浏览器里的钟差得太远时也用 made */
export function useNow(made: number, days = 12): number {
  const now = useBrowserValue(minute);
  return now !== undefined && now > made - 3_600_000 && now < made + days * 86_400_000 ? now : made;
}

type Style = "time" | "day" | "date" | "full";
const STYLES: Record<Style, Intl.DateTimeFormatOptions> = {
  time: { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hourCycle: "h23" },
  day: { month: "short", day: "numeric", weekday: "short" },
  date: { year: "numeric", month: "short", day: "numeric" },
  full: { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hourCycle: "h23" },
};

/** 一个时刻。zone 写死时（例如东京的星期一）不跟着访问的人变 */
export function When({ at, as = "time", zone }: { at: number; as?: Style; zone?: string }) {
  const { locale } = useI18n();
  const own = useZone();
  return (
    <time dateTime={new Date(at).toISOString()} className="whitespace-nowrap" suppressHydrationWarning>
      {new Intl.DateTimeFormat(locale, { ...STYLES[as], timeZone: zone ?? own }).format(at)}
    </time>
  );
}

/** “时间按日本标准时间显示。” */
export function ZoneNote({ text }: { text: string }) {
  const { locale } = useI18n();
  const zone = useZone();
  const name = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "long" }).formatToParts(0).find((p) => p.type === "timeZoneName")?.value ?? zone;
  return <span suppressHydrationWarning>{text.replace("{zone}", name)}</span>;
}

/** 把一句话里的 {time}、{sign} 换成文字或组件 */
export function Fill({ text, with: values }: { text: string; with: Record<string, ReactNode> }) {
  return text.split(/\{(\w+)\}/).map((part, i) => <Fragment key={i}>{i % 2 ? values[part] : part}</Fragment>);
}
