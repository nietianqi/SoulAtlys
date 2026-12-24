import { PublicPage } from "@/components/seo/PublicPage";
import { metadataFor } from "@/lib/pageCopy";
import { AstroDice } from "./AstroDice";

export const generateMetadata = metadataFor("/astro-dice");

export default function Page({ params }: PageProps<"/[locale]/astro-dice">) {
  return (
    <PublicPage params={params} path="/astro-dice">
      <AstroDice />
    </PublicPage>
  );
}
