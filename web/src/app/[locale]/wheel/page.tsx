import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { FortuneWheel } from "./FortuneWheel";

export const generateMetadata = metadataFor("/wheel");

export default function Page({ params }: PageProps<"/[locale]/wheel">) {
  return (
    <PublicPage params={params} path="/wheel">
      <FortuneWheel>
        <ToolGuide params={params} path="/wheel" />
      </FortuneWheel>
    </PublicPage>
  );
}
