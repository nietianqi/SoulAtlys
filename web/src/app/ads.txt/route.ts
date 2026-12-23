import { adsenseClient, adsTxt } from "@/lib/adsense";

/** 没有配置 AdSense 时不提供这个文件 */
export function GET() {
  const client = adsenseClient();
  return client ? new Response(adsTxt(client), { headers: { "content-type": "text/plain; charset=utf-8" } }) : new Response(null, { status: 404 });
}
