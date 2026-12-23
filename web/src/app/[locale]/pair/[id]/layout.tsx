import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false }, alternates: { canonical: null, languages: {} } };

export default function PairDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
