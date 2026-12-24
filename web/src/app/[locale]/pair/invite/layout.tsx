import type { Metadata } from "next";

// 邀请链接只给一个人：不把网址带给别的网站。不收录是根布局的默认设置
export const metadata: Metadata = { referrer: "no-referrer" };

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
