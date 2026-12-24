import type { NextRequest } from "next/server";
import { LOCALE_COOKIE, landingLocale } from "@/i18n/usual";

/** 打开 / 时转到合适的语言，规则见 landingLocale。每个人不一样，所以不能缓存 */
export async function GET(request: NextRequest) {
  const locale = landingLocale(request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get("accept-language"));
  return new Response(null, {
    status: 307,
    // 写相对地址：服务器在反向代理后面，拿到的域名可能不是用户看到的
    headers: { Location: `/${locale}${request.nextUrl.search}`, "Cache-Control": "private, no-store", Vary: "Accept-Language, Cookie" },
  });
}
