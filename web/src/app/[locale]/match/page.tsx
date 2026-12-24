import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { Match } from "./Match";

export const generateMetadata = metadataFor("/match");

export default function Page({ params }: PageProps<"/[locale]/match">) {
  return (
    <PublicPage params={params} path="/match">
      <Match />
    </PublicPage>
  );
}
