import type { Metadata } from "next";

// 邀请链接只给一个人：不让搜索引擎收录，也不把网址带给别的网站
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer", alternates: { canonical: null, languages: {} } };

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
