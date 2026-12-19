import type { Metadata, Viewport } from "next";
import { Noto_Serif_SC } from "next/font/google";
import { notFound } from "next/navigation";
import Script from "next/script";
import { ThemeSync } from "@/components/shell/ThemeSync";
import { isLocale, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { I18nProvider } from "@/i18n/provider";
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
  return { title: t.meta.title, description: t.meta.description };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eceffa" },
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
            <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-clip">{children}</div>
          </SessionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
