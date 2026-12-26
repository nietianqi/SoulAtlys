import { PracticePage } from "@/components/practice/PracticePage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/practice/thought-record");

export default function Page({ params }: PageProps<"/[locale]/practice/thought-record">) {
  return <PracticePage params={params} path="/practice/thought-record" />;
}
