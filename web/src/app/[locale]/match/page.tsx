import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { Match } from "./Match";

export const generateMetadata = metadataFor("/match");

export default function Page({ params }: PageProps<"/[locale]/match">) {
  return (
    <PublicPage params={params} path="/match">
      <Match>
        <ToolGuide params={params} path="/match" />
      </Match>
    </PublicPage>
  );
}
