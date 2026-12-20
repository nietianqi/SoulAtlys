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

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: lanAddresses,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [{ source: "/", destination: "/zh-Hans", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
