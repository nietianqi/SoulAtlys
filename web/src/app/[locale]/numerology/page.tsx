import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { Numerology } from "./Numerology";

export const generateMetadata = metadataFor("/numerology");

export default function Page({ params }: PageProps<"/[locale]/numerology">) {
  return (
    <PublicPage params={params} path="/numerology">
      <Numerology />
    </PublicPage>
  );
}
