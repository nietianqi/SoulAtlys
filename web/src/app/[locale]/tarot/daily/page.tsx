import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { DailyDraw } from "./DailyDraw";

export const generateMetadata = metadataFor("/tarot/daily");

export default function Page({ params }: PageProps<"/[locale]/tarot/daily">) {
  return (
    <PublicPage params={params} path="/tarot/daily">
      <DailyDraw>
        <ToolGuide params={params} path="/tarot/daily" />
      </DailyDraw>
    </PublicPage>
  );
}
