import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { Explore } from "./Explore";

export const generateMetadata = metadataFor("/explore");

export default function Page({ params }: PageProps<"/[locale]/explore">) {
  return (
    <PublicPage params={params} path="/explore">
      <Explore />
    </PublicPage>
  );
}
