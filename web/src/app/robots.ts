import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/**
 * 正式网站全部允许抓取：不该收录的页面写了 noindex，拦住抓取反而让搜索引擎看不到这个标记。
 * 也不要拦 /api，图鉴和星座的正文目前要靠它加载。私密内容靠登录和服务端权限保护，不靠这里。
 */
export default function robots(): MetadataRoute.Robots {
  // 没有配置网站地址的是开发或预览环境，不让抓取
  if (!siteUrl) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${siteUrl}/sitemap.xml` };
}
