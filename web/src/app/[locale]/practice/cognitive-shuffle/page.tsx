import { PracticePage } from "@/components/practice/PracticePage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/practice/cognitive-shuffle");

export default function Page({ params }: PageProps<"/[locale]/practice/cognitive-shuffle">) {
  return <PracticePage params={params} path="/practice/cognitive-shuffle" />;
}
