import { PracticePage } from "@/components/practice/PracticePage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/practice/muscle-relaxation");

export default function Page({ params }: PageProps<"/[locale]/practice/muscle-relaxation">) {
  return <PracticePage params={params} path="/practice/muscle-relaxation" />;
}
