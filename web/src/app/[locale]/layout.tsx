import type { Metadata, Viewport } from "next";
import { Noto_Serif_SC } from "next/font/google";
import { notFound } from "next/navigation";
import Script from "next/script";
import { Suspense } from "react";
import { TabBar } from "@/components/shell/TabBar";
import { ThemeSync } from "@/components/shell/ThemeSync";
import { isLocale, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { I18nProvider } from "@/i18n/provider";
import { adsenseClient } from "@/lib/adsense";
import { SessionProvider } from "@/lib/session";
import { themeInitScript } from "@/lib/theme";
import "../globals.css";

const serif = Noto_Serif_SC({
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-noto-serif",
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = getMessages(isLocale(locale) ? locale : "zh-Hans");
  const client = adsenseClient();
  return {
    title: t.meta.title, description: t.meta.description,
    // 默认不让搜索引擎收录。要收录的页面写进 lib/pages.ts，由 pageMetadata 放开
    robots: { index: false },
    ...(client && { other: { "google-adsense-account": client } }),
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6ff" },
    { media: "(prefers-color-scheme: dark)", color: "#050507" },
  ],
};

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale} className={serif.variable} suppressHydrationWarning>
      <body>
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <ThemeSync />
        <I18nProvider locale={locale} messages={getMessages(locale)}>
          <SessionProvider>
            <div className="app-shell relative mx-auto flex min-h-dvh w-full flex-col overflow-x-clip">
              {children}
              {/* 动态路由在构建时还不知道路径，TabBar 里的 usePathname 需要 Suspense 兜底 */}
              <Suspense fallback={null}>
                <TabBar />
              </Suspense>
            </div>
          </SessionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
