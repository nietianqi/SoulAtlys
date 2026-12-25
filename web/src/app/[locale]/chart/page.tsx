import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { chartWords } from "@/content/tools/chart";
import { isLocale } from "@/i18n/config";
import { metadataFor } from "@/lib/pageCopy";
import { Chart } from "./Chart";

export const generateMetadata = metadataFor("/chart");

export default async function Page({ params }: PageProps<"/[locale]/chart">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <PublicPage params={params} path="/chart">
      <Chart words={chartWords[locale]}>
        <ToolGuide params={params} path="/chart" />
      </Chart>
    </PublicPage>
  );
}
