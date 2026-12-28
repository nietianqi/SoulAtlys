import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// 后端地址。开发时前端把 /api/* 转发给 Spring Boot，浏览器只和同一个域名通信，不需要 CORS。
const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

// 开发服务器默认只认 localhost，用手机通过本机局域网地址（如 192.168.0.70:3000）打开时，
// 页面脚本连不上开发服务器，按钮点不动、数据也不加载。这里放行本机自己的局域网 IPv4 地址，换网络后重启 pnpm dev 即可。
const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((net) => net && net.family === "IPv4" && !net.internal)
  .map((net) => net!.address);

// 构建缓存不会发现转换脚本改了，所以把它的指纹写进参数，一改就重新转换
const textLoader = "./scripts/text-loader.mjs";
const textLoaderVersion = createHash("sha256").update(readFileSync(textLoader)).digest("hex");

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: lanAddresses,
  cacheComponents: true,
  partialPrefetching: true,
  // 网站运行时会把更新过的网页写回 .next。检查脚本和本机预览用的是假的或本机的后端，写回去会弄脏构建结果，所以它们设 KEEP_BUILD，只留在内存里
  // 对不上任何路径的网址用 app/global-not-found.tsx：根布局在 [locale] 里面，普通的 not-found 管不到
  experimental: { isrFlushToDisk: !process.env.KEEP_BUILD, globalNotFound: true },
  turbopack: {
    rules: {
      // 文字不打进网页脚本，每种语言一个文件，见 src/i18n/dict.ts
      "*.ts": {
        condition: { all: ["browser", "production", { path: /^src\/i18n\/[\w-]+\.ts$/ }] },
        loaders: [{ loader: textLoader, options: { version: textLoaderVersion } }],
      },
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
      // 开头不是语言的网址（/no-such、/foo.html）会被当成 [locale]，显示的是框架自带的英文 404。转到一个不存在的地址，才会用 global-not-found。
      // 真有的文件（robots.txt、public 里的）先匹配，不到这里；该补语言的在 proxy.ts 里已经跳走了
      { source: "/:path((?!(?:zh-Hans|ja|en|ko|api|_next|texts|refresh|art|deck)(?:/|$)).+)", destination: "/en/404" },
    ];
  },
};

export default nextConfig;
