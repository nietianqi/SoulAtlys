import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { Lenormand } from "./Lenormand";

export const generateMetadata = metadataFor("/lenormand");

export default function Page({ params }: PageProps<"/[locale]/lenormand">) {
  return (
    <PublicPage params={params} path="/lenormand">
      <Lenormand>
        <ToolGuide params={params} path="/lenormand" />
      </Lenormand>
    </PublicPage>
  );
}
