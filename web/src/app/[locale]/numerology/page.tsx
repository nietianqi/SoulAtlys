import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { Numerology } from "./Numerology";

export const generateMetadata = metadataFor("/numerology");

export default function Page({ params }: PageProps<"/[locale]/numerology">) {
  return (
    <PublicPage params={params} path="/numerology">
      <Numerology>
        <ToolGuide params={params} path="/numerology" />
      </Numerology>
    </PublicPage>
  );
}
