import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { FortuneWheel } from "./FortuneWheel";

export const generateMetadata = metadataFor("/wheel");

export default function Page({ params }: PageProps<"/[locale]/wheel">) {
  return (
    <PublicPage params={params} path="/wheel">
      <FortuneWheel />
    </PublicPage>
  );
}
