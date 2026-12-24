import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { Home } from "./Home";

export const generateMetadata = metadataFor("");

export default function Page({ params }: PageProps<"/[locale]">) {
  return (
    <PublicPage params={params} path="">
      <Home />
    </PublicPage>
  );
}
