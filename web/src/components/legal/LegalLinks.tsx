"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";

/** 服务条款和隐私政策的入口。首页必须能找到隐私政策（Google 品牌验证的要求），不要去掉 */
export function LegalLinks() {
  const { t, href } = useI18n();
  return (
    <div className="flex flex-wrap justify-center gap-x-6 text-[13px] text-muted">
      <Link href={href("/terms")} className="flex min-h-11 items-center underline underline-offset-4">
        {t.legal.terms}
      </Link>
      <Link href={href("/privacy-policy")} className="flex min-h-11 items-center underline underline-offset-4">
        {t.legal.privacy}
      </Link>
    </div>
  );
}
