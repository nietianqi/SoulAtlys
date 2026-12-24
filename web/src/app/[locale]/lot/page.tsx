import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { Lot } from "./Lot";

export const generateMetadata = metadataFor("/lot");

export default function Page({ params }: PageProps<"/[locale]/lot">) {
  return (
    <PublicPage params={params} path="/lot">
      <Lot />
    </PublicPage>
  );
}
