import type { Metadata } from "next";
import { LegalPage, legalMetadata } from "@/components/legal/LegalPage";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> {
  return legalMetadata((await params).locale, "terms");
}

export default async function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  return <LegalPage locale={(await params).locale} doc="terms" />;
}
