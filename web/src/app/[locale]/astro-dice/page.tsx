import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { AstroDice } from "./AstroDice";

export const generateMetadata = metadataFor("/astro-dice");

export default function Page({ params }: PageProps<"/[locale]/astro-dice">) {
  return (
    <PublicPage params={params} path="/astro-dice">
      <AstroDice>
        <ToolGuide params={params} path="/astro-dice" />
      </AstroDice>
    </PublicPage>
  );
}
