import type { Metadata } from "next";
import { LegalPage, legalMetadata } from "@/components/legal/LegalPage";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy-policy">): Promise<Metadata> {
  return legalMetadata((await params).locale, "privacy");
}

/** 隐私政策，公开可读。/privacy 是登录后管理数据的隐私中心，两者不同 */
export default async function PrivacyPolicyPage({ params }: PageProps<"/[locale]/privacy-policy">) {
  return <LegalPage locale={(await params).locale} doc="privacy" />;
}
