import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { LOCALE_COOKIE } from "@/i18n/usual";
import { localizedPath } from "@/lib/routes";

/** 只处理开头没有写语言、或者语言写法不对的网址。已经带语言的页面、接口和文件不经过这里，不会变慢 */
export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  const next = localizedPath(pathname, request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get("accept-language"));
  if (!next) return NextResponse.next();
  // 这里要给完整的网址，框架发出去之前会去掉域名（和 app/route.ts 一样，用户看到的是相对地址）
  return NextResponse.redirect(new URL(next.to + search, request.url), {
    status: next.fixed ? 308 : 307,
    headers: next.fixed ? undefined : { "Cache-Control": "private, no-store", Vary: "Accept-Language, Cookie" },
  });
}

export const config = { matcher: ["/((?!(?:zh-Hans|ja|en|ko)(?:/|$)|(?:api|_next|texts|art|deck)/|.*\\.).+)"] };
