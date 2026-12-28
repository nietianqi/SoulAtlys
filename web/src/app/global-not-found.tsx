import type { Metadata, Viewport } from "next";
import { MissingAnywhere } from "@/components/shell/Missing";
import { defaultLocale, locales } from "@/i18n/config";
import { LOCALE_COOKIE } from "@/i18n/usual";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = { title: "404 · SoulAtlys", robots: { index: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// 只有一份网页，构建时就做好，乱打的网址再多也不用服务器算。语言看网址开头，没有就看已选语言、浏览器语言
const languageScript = `(function(){
  var supported=${JSON.stringify(locales)}, path=location.pathname.split("/")[1], saved="";
  try {
    var prefix=${JSON.stringify(LOCALE_COOKIE + "=")};
    var pair=document.cookie.split(";").map(function(x){return x.trim()}).find(function(x){return x.startsWith(prefix)});
    if(pair) saved=pair.slice(prefix.length);
  } catch(e) {}
  var browser=[].concat(navigator.languages||[],navigator.language||"").map(function(tag){
    if(!/^[a-z]{2,3}(?:[-_][a-z0-9]{1,8})*$/.test(tag.toLowerCase())) return "";
    var code=tag.toLowerCase().split(/[-_]/)[0];
    return code==="zh"?"zh-Hans":code;
  });
  document.documentElement.lang=[path,saved].concat(browser).find(function(x){return supported.includes(x)})||${JSON.stringify(defaultLocale)};
})();`;

/** 对不上任何路径的网址。不经过 [locale]/layout.tsx，所以样式、主题和语言都要自己准备 */
export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript + languageScript }} />
      </head>
      <body>
        <div className="app-shell relative mx-auto flex min-h-dvh w-full flex-col"><MissingAnywhere /></div>
      </body>
    </html>
  );
}
