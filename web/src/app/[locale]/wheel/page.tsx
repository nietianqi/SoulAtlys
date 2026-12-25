import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { wheelPresets } from "@/content/tools/wheel";
import { isLocale } from "@/i18n/config";
import { metadataFor } from "@/lib/pageCopy";
import { FortuneWheel } from "./FortuneWheel";

export const generateMetadata = metadataFor("/wheel");

export default async function Page({ params }: PageProps<"/[locale]/wheel">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <PublicPage params={params} path="/wheel">
      <FortuneWheel presets={wheelPresets[locale]}>
        <ToolGuide params={params} path="/wheel" />
      </FortuneWheel>
    </PublicPage>
  );
}
