import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { Lot } from "./Lot";

export const generateMetadata = metadataFor("/lot");

export default function Page({ params }: PageProps<"/[locale]/lot">) {
  return (
    <PublicPage params={params} path="/lot">
      <Lot>
        <ToolGuide params={params} path="/lot" />
      </Lot>
    </PublicPage>
  );
}
