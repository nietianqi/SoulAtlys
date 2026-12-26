import { PracticePage } from "@/components/practice/PracticePage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/practice/grounding");

export default function Page({ params }: PageProps<"/[locale]/practice/grounding">) {
  return <PracticePage params={params} path="/practice/grounding" />;
}
